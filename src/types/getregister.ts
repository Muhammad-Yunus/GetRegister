export interface User {
  id: number;
  email: string;
  name: string;
  role: string;
}

export interface ParsingLogEntry {
  level: 'OK' | 'INFO' | 'WARN' | 'ERR';
  message: string;
  timestamp: string;
}

export interface ParsingHistoryItem {
  id: number | null;
  datasheetId: number | null;
  fileName: string;
  detectedDevice: string;
  targetLanguage: string;
  registerName: string;
  baseAddress: string;
  bitfieldCount: number;
  logs: ParsingLogEntry[];
  generatedCode: string;
  createdAt: number;
}

export interface LoadedDatasheet {
  fileName: string;
  mimeType: string;
  fileBase64?: string;
  objectUrl?: string;
  isSample: boolean;
}

export const TARGET_LANGUAGES = [
  'C (Header)',
  'C++ (constexpr Struct)',
  'Rust (PAC/RegisterBlock)',
] as const;

export const INITIAL_SAMPLE_LOGS: ParsingLogEntry[] = [
  {
    level: 'OK',
    message: 'Component: STM32F4xx USART1 | Bus: APB2 MMIO | Addr: 0x40011000',
    timestamp: '02:21:04',
  },
  {
    level: 'OK',
    message: 'Detected USART_SR register at offset 0x00 (reset 0x00C0)',
    timestamp: '02:21:04',
  },
  {
    level: 'INFO',
    message: 'Bit 0: PE (Parity Error)',
    timestamp: '02:21:04',
  },
  {
    level: 'INFO',
    message: 'Bit 1: FE (Framing Error)',
    timestamp: '02:21:04',
  },
  {
    level: 'INFO',
    message: 'Bit 2: NF (Noise Detected Flag)',
    timestamp: '02:21:04',
  },
  {
    level: 'INFO',
    message: 'Bit 3: ORE (Overrun Error)',
    timestamp: '02:21:04',
  },
  {
    level: 'INFO',
    message: 'Bit 4: IDLE (IDLE Line Detected)',
    timestamp: '02:21:04',
  },
  {
    level: 'INFO',
    message: 'Bit 5: RXNE (Read Data Register Not Empty)',
    timestamp: '02:21:04',
  },
  {
    level: 'INFO',
    message: 'Bit 6: TC (Transmission Complete)',
    timestamp: '02:21:04',
  },
  {
    level: 'INFO',
    message: 'Bit 7: TXE (Transmit Data Register Empty)',
    timestamp: '02:21:04',
  },
  {
    level: 'INFO',
    message: 'Bit 8: LBD (LIN Break Detection Flag)',
    timestamp: '02:21:04',
  },
];

export const INITIAL_SAMPLE_CODE = `#ifndef USART1_REGS_H
#define USART1_REGS_H

#include <stdint.h>

#define USART1_BASE        0x40011000UL
#define USART_SR_OFFSET    0x00000000UL
#define USART_SR_PE_Msk    (1UL << 0)
#define USART_SR_FE_Msk    (1UL << 1)
#define USART_SR_NF_Msk    (1UL << 2)
#define USART_SR_ORE_Msk   (1UL << 3)
#define USART_SR_IDLE_Msk  (1UL << 4)
#define USART_SR_RXNE_Msk  (1UL << 5)
#define USART_SR_TC_Msk    (1UL << 6)
#define USART_SR_TXE_Msk   (1UL << 7)

typedef struct {
  volatile uint32_t SR;     // Status register (offset 0x00, reset 0x00C0)
  volatile uint32_t DR;     // Data register (offset 0x04)
  volatile uint32_t BRR;    // Baud rate register (offset 0x08)
  volatile uint32_t CR1;    // Control register 1 (offset 0x0C)
  volatile uint32_t CR2;    // Control register 2 (offset 0x10)
  volatile uint32_t CR3;    // Control register 3 (offset 0x14)
} USART_TypeDef;

#endif /* USART1_REGS_H */`;
