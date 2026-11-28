import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { Server as SocketIOServer } from 'socket.io';

export interface ParsingLogEntry {
  level: 'OK' | 'INFO' | 'WARN' | 'ERR';
  message: string;
  timestamp: string;
}

export interface ParseInput {
  fileName: string;
  mimeType: string;
  fileBase64?: string;
  useSampleDatasheet?: boolean;
  targetLanguage: string;
  socketId?: string;
}

export interface ParseResult {
  logs: ParsingLogEntry[];
  code: string;
  registerName: string;
  detectedDevice: string;
  baseAddress: string;
  bitfieldCount: number;
}

const SAMPLE_STM32F4_DATASHEET_TEXT = `
STM32F4xx Reference Manual — Register Map Excerpt
Peripheral: USART1 (Universal Synchronous Asynchronous Receiver Transmitter)
Base Address: 0x40011000 (APB2 Bus)

Table 1. USART_SR (Status Register) — Address Offset: 0x00, Reset value: 0x00C0
Bit 31:10 | Reserved, must be kept at reset value.
Bit 9     | CTS: CTS flag (0: No change occurred on the CTS status line, 1: A change occurred on the CTS status line)
Bit 8     | LBD: LIN break detection flag (0: LIN break not detected, 1: LIN break detected)
Bit 7     | TXE: Transmit data register empty (0: Data is not transferred to the shift register, 1: Data is transferred to the shift register)
Bit 6     | TC: Transmission complete (0: Transmission is not complete, 1: Transmission is complete)
Bit 5     | RXNE: Read data register not empty (0: Data is not received, 1: Received data is ready to be read)
Bit 4     | IDLE: IDLE line detected (0: No Idle Line detected, 1: Idle Line is detected)
Bit 3     | ORE: Overrun error (0: No Overrun error, 1: Overrun error is detected)
Bit 2     | NF: Noise detected flag (0: No noise is detected, 1: Noise is detected)
Bit 1     | FE: Framing error (0: No Framing error is detected, 1: Framing error or break character is detected)
Bit 0     | PE: Parity error (0: No parity error, 1: Parity error)

Additional USART1 Register Map Summary:
Offset 0x04 | USART_DR  | Data register (Bits 8:0 DR[8:0] Data value)
Offset 0x08 | USART_BRR | Baud rate register (Bits 15:4 DIV_Mantissa, Bits 3:0 DIV_Fraction)
Offset 0x0C | USART_CR1 | Control register 1 (UE, PCE, PS, TXEIE, TCIE, RXNEIE, TE, RE)
Offset 0x10 | USART_CR2 | Control register 2 (LINEN, STOP[1:0], CLKEN)
Offset 0x14 | USART_CR3 | Control register 3 (CTSE, RTSE, DMAT, DMAR)
`;

function nowTimestamp(): string {
  return new Date().toTimeString().slice(0, 8);
}

function getGenAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildSystemInstruction(targetLanguage: string): string {
  return `You are an expert embedded systems and electronics datasheet register parser.
Your job is to inspect the provided datasheet document (PDF or image of a register/command table) for ANY electronic component—such as an MCU peripheral, TFT/OLED display controller (e.g. ST7789V, ILI9341), I2C/SPI sensor (e.g. BME280, MPU6050), PMIC, ADC/DAC, motor driver, RF transceiver, or memory IC—and extract ONLY registers, commands, addresses, offsets, and bitfields that are explicitly documented in the provided datasheet.

CRITICAL GROUNDING RULES:
1. NEVER assume the component is an ARM Cortex-M MCU or internal peripheral unless the datasheet explicitly states so.
2. NEVER invent or hallucinate base addresses (such as FSMC/FMC 0x60000000) or registers not present in the source document. If the part uses I2C 7-bit addresses, SPI register addresses, or command opcodes instead of a memory-mapped base address, use the exact datasheet register/command hex addresses and omit fabricated MMIO base addresses.
3. Every register name, command code, address offset, reset value, bit position, and bitmask MUST come directly and logically from the uploaded PDF/image datasheet.
4. If the uploaded document has multiple pages, scan the register map / command table / register description sections carefully and extract the documented registers and bitfields accurately.

STRICT OUTPUT PROTOCOL:
Output ONLY in this exact two-section format, with NO markdown code fences (\`\`\`), and NO conversational prose outside the sections:

===PARSING_LOG===
[OK] Component: <EXACT_PART_NAME> | Bus: <INTERFACE_OR_BUS> | Addr: <BASE_OR_PRIMARY_HEX_ADDR>
[OK] Detected <REGISTER_OR_CMD_NAME> at <OFFSET_OR_HEX_ADDR>
[INFO] Bit <N_OR_RANGE>: <BIT_NAME> (<Short Datasheet Description>)
... (emit concise [OK] / [INFO] lines for each register, command, and bitfield found in the datasheet; emit [WARN] only if a page/table is partially truncated or reset value is unspecified in the source)
===GENERATED_CODE===
<Clean, compile-ready ${targetLanguage} code strictly derived from the datasheet:
- For "C (Header)":
  1. Header guard (#ifndef <PART>_REGS_H / #define <PART>_REGS_H) and #include <stdint.h>
  2. Exact datasheet address/command/offset #define macros (only addresses explicitly in the datasheet)
  3. Exact bit position (_Pos) and bitmask (_Msk) #define macros for documented bitfields
  4. Typedef structs with volatile uint32_t / uint16_t / uint8_t fields (matching the datasheet register width) and bitfield unions/structs with inline // comments showing exact offset & reset value from the datasheet
- For "C++ (constexpr Struct)":
  Modern C++20 constexpr address/command constants, bitmask enums, and volatile struct layout grounded in the datasheet.
- For "Rust (PAC/RegisterBlock)":
  Idiomatic bare-metal Rust volatile register block / command constants and bitmask constants grounded in the datasheet.>
===END===

Formatting rules:
- Emit each log line and each code line cleanly separated by newlines.
- Never wrap output in \`\`\`c, \`\`\`cpp, \`\`\`rust, or \`\`\` markdown fences.`;
}

export async function parseDatasheetStream(
  input: ParseInput,
  io: SocketIOServer
): Promise<ParseResult> {
  const emitLog = (entry: ParsingLogEntry) => {
    if (input.socketId) {
      io.to(input.socketId).emit('parse:log', entry);
    }
  };

  const emitCodeLine = (lineNumber: number, line: string) => {
    if (input.socketId) {
      io.to(input.socketId).emit('parse:code:line', { lineNumber, line });
    }
  };

  const logs: ParsingLogEntry[] = [];
  const codeLines: string[] = [];

  const pushLog = (level: ParsingLogEntry['level'], message: string) => {
    const entry: ParsingLogEntry = {
      level,
      message,
      timestamp: nowTimestamp(),
    };
    logs.push(entry);
    emitLog(entry);
  };

  try {
    const ai = getGenAIClient();

    pushLog('INFO', `Initializing datasheet parser (${input.targetLanguage})`);
    pushLog('INFO', `Reading source document: ${input.fileName}`);

    const userPrompt = `Inspect the attached datasheet (${input.fileName}) and extract its documented registers, command/register addresses, offsets, and bitfield descriptions strictly from the datasheet itself into ${input.targetLanguage} code.`;

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

    if (input.fileBase64 && !input.useSampleDatasheet) {
      const cleanBase64 = input.fileBase64.includes(',')
        ? input.fileBase64.split(',')[1]
        : input.fileBase64;
      parts.push({
        inlineData: {
          mimeType: input.mimeType || 'application/pdf',
          data: cleanBase64,
        },
      });
      parts.push({ text: userPrompt });
    } else {
      parts.push({
        text: `${userPrompt}\n\nDatasheet Source Document (${input.fileName}):\n${SAMPLE_STM32F4_DATASHEET_TEXT}`,
      });
    }

    const stream = await ai.models.generateContentStream({
      model: 'gemini-4-hydrogen',
      contents: { parts },
      config: {
        systemInstruction: buildSystemInstruction(input.targetLanguage),
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    let section: 'NONE' | 'LOG' | 'CODE' | 'DONE' = 'NONE';
    let buffer = '';

    const processLine = (rawLine: string) => {
      const line = rawLine.replace(/\r$/, '');
      const trimmed = line.trim();

      if (trimmed === '===PARSING_LOG===') {
        section = 'LOG';
        return;
      }
      if (trimmed === '===GENERATED_CODE===') {
        section = 'CODE';
        return;
      }
      if (trimmed === '===END===') {
        section = 'DONE';
        return;
      }
      if (trimmed.startsWith('```')) {
        return;
      }

      if (section === 'LOG' && trimmed.length > 0) {
        const match = trimmed.match(/^\[(OK|INFO|WARN|ERR)\]\s*(.+)$/i);
        if (match) {
          pushLog(match[1].toUpperCase() as ParsingLogEntry['level'], match[2]);
        } else {
          pushLog('INFO', trimmed);
        }
      } else if (section === 'CODE') {
        codeLines.push(line);
        emitCodeLine(codeLines.length, line);
      }
    };

    for await (const chunk of stream) {
      const text = chunk.text;
      if (!text) continue;
      buffer += text;

      let newlineIndex = buffer.indexOf('\n');
      while (newlineIndex !== -1) {
        const completeLine = buffer.slice(0, newlineIndex);
        buffer = buffer.slice(newlineIndex + 1);
        processLine(completeLine);
        newlineIndex = buffer.indexOf('\n');
      }
    }

    if (buffer.trim().length > 0) {
      processLine(buffer);
    }

    const fullCode = codeLines.join('\n').trim();

    // Parse auto-detected component metadata from log or code
    const componentLog = logs.find((l) => /^Component:/i.test(l.message));
    const componentMatch = componentLog?.message.match(
      /^Component:\s*([^|]+)(?:\|\s*Bus:\s*([^|]+))?(?:\|\s*Addr:\s*(.+))?$/i
    );

    const detectedPart = componentMatch?.[1]?.trim();
    const detectedBus = componentMatch?.[2]?.trim();
    const detectedAddr = componentMatch?.[3]?.trim();

    const addrMatch =
      (detectedAddr && detectedAddr.match(/0x[0-9A-Fa-f]+/)) ||
      fullCode.match(/0x[0-9A-Fa-f]{2,8}/) ||
      logs.map((l) => l.message.match(/0x[0-9A-Fa-f]{2,8}/)).find(Boolean);
    const baseAddress = addrMatch ? addrMatch[0] : '0x00';

    const structMatch = fullCode.match(/\}\s*([A-Za-z0-9_]+)\s*;/);
    const defineMatch = fullCode.match(/#define\s+([A-Za-z0-9_]+?)_(?:BASE|REGS_H|CMD|REG)/);
    const registerName =
      structMatch?.[1] ||
      defineMatch?.[1] ||
      detectedPart?.replace(/[^A-Za-z0-9_]/g, '_') ||
      input.fileName.replace(/\.[^/.]+$/, '').replace(/[^A-Za-z0-9_]/g, '_');

    const detectedDevice =
      detectedPart && detectedBus
        ? `${detectedPart} (${detectedBus})`
        : detectedPart ||
          input.fileName.replace(/\.[^/.]+$/, '');

    const bitfieldCount = logs.filter((l) => /\bBit\s+\d+/i.test(l.message)).length;

    pushLog('OK', `Code generation complete (${codeLines.length} lines ready for export)`);

    const result: ParseResult = {
      logs,
      code: fullCode,
      registerName,
      detectedDevice,
      baseAddress,
      bitfieldCount,
    };

    if (input.socketId) {
      io.to(input.socketId).emit('parse:complete', result);
    }

    return result;
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Failed to parse datasheet with AI engine.';
    pushLog('ERR', message);
    if (input.socketId) {
      io.to(input.socketId).emit('parse:error', { message });
    }
    throw err;
  }
}
