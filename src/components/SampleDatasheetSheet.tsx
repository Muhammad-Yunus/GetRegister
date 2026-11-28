const REGISTER_ROWS = [
  { bit: '0', sym: 'PE', name: 'Parity error (0: No parity error, 1: Parity error)', tone: 'blue' },
  { bit: '1', sym: 'FE', name: 'Framing error (0: No framing error, 1: Framing error detected)', tone: 'blue' },
  { bit: '2', sym: 'NF', name: 'Noise detected flag (0: No noise, 1: Noise detected)', tone: 'blue' },
  { bit: '3', sym: 'ORE', name: 'Overrun error (0: No overrun, 1: Overrun error detected)', tone: 'blue' },
  { bit: '4', sym: 'IDLE', name: 'IDLE line detected (0: No idle line, 1: Idle line detected)', tone: 'blue' },
  { bit: '5', sym: 'RXNE', name: 'Read data register not empty (0: Empty, 1: Data ready)', tone: 'blue' },
  { bit: '6', sym: 'TC', name: 'Transmission complete (0: In progress, 1: Complete)', tone: 'blue' },
  { bit: '7', sym: 'TXE', name: 'Transmit data register empty (0: Full, 1: Empty)', tone: 'amber' },
  { bit: '8', sym: 'LBD', name: 'LIN break detection flag (0: Not detected, 1: Detected)', tone: 'amber' },
  { bit: '9', sym: 'CTS', name: 'CTS flag (0: No change on CTS line, 1: Change occurred)', tone: 'amber' },
  { bit: '31:10', sym: 'Res.', name: 'Reserved, must be kept at reset value (0x000000)', tone: 'plain' },
] as const;

const OFFSET_ROWS = [
  { offset: '0x04', reg: 'USART_DR', desc: 'Data register — Bits [8:0] DR[8:0] transmit/receive value', tone: 'plain' },
  { offset: '0x08', reg: 'USART_BRR', desc: 'Baud rate register — DIV_Mantissa[15:4], DIV_Fraction[3:0]', tone: 'amber' },
  { offset: '0x0C', reg: 'USART_CR1', desc: 'Control register 1 — UE, PCE, PS, TXEIE, TCIE, RXNEIE, TE, RE', tone: 'plain' },
  { offset: '0x10', reg: 'USART_CR2', desc: 'Control register 2 — LINEN, STOP[1:0], CLKEN, CPOL, CPHA', tone: 'plain' },
] as const;

export function SampleDatasheetSheet({ zoom }: { zoom: number }) {
  return (
    <div
      className="bg-white border border-[#D8E0EC] shadow-xs mx-auto text-[#0F172A] origin-top transition-transform duration-150"
      style={{
        width: '100%',
        maxWidth: '520px',
        transform: `scale(${zoom})`,
        transformOrigin: 'top center',
      }}
    >
      <div className="px-6 py-5 text-[10.5px] leading-[1.35]">
        {/* Top Reference Manual Header */}
        <div className="flex items-center justify-between text-[9.5px] font-semibold text-[#334155] border-b border-[#0F172A] pb-1 mb-3">
          <span>STM32F4xx</span>
          <span>RM0090 Register Map</span>
        </div>

        <h4 className="text-[14px] font-bold text-[#0F172A] tracking-tight mb-1">
          STM32F4xx Register Map
        </h4>
        <p className="text-[9.5px] text-[#475569] mb-3 leading-snug">
          The following table summarizes the USART1 Status Register (USART_SR) memory-mapped bitfields,
          reset state (0x00C0), and peripheral register offsets starting at APB2 base address 0x40011000.
        </p>

        <div className="text-[10px] font-bold text-[#0F172A] mb-1.5">
          Table 1. USART_SR Register Table
        </div>

        {/* Main Register Table */}
        <table className="w-full border-collapse border border-[#334155] text-[9.2px] tabular-nums">
          <thead>
            <tr className="bg-[#F1F5F9] text-[#0F172A] font-semibold">
              <th className="border border-[#475569] px-1.5 py-1 text-left w-[72px]">Base</th>
              <th className="border border-[#475569] px-1.5 py-1 text-center w-[34px]">Bit</th>
              <th className="border border-[#475569] px-1.5 py-1 text-center w-[46px]">Symbol</th>
              <th className="border border-[#475569] px-1.5 py-1 text-left">Description</th>
            </tr>
          </thead>
          <tbody>
            {REGISTER_ROWS.map((row, idx) => {
              const bgClass =
                row.tone === 'blue'
                  ? 'bg-[#DCE8FC]'
                  : row.tone === 'amber'
                  ? 'bg-[#FEF6D8]'
                  : 'bg-white';
              return (
                <tr key={row.bit}>
                  {idx === 0 && (
                    <td
                      rowSpan={REGISTER_ROWS.length}
                      className="border border-[#475569] px-1.5 py-1 font-mono font-semibold text-[#1E293B] bg-[#DCE8FC] align-middle text-center"
                    >
                      0x40011000
                      <div className="text-[8px] font-normal text-[#475569] mt-0.5">
                        Offset 0x00
                      </div>
                    </td>
                  )}
                  <td className={`border border-[#475569] px-1.5 py-0.5 text-center font-mono ${bgClass}`}>
                    {row.bit}
                  </td>
                  <td className={`border border-[#475569] px-1.5 py-0.5 text-center font-mono font-semibold ${bgClass}`}>
                    {row.sym}
                  </td>
                  <td className={`border border-[#475569] px-1.5 py-0.5 text-[#1E293B] ${bgClass}`}>
                    {row.name}
                  </td>
                </tr>
              );
            })}

            {/* Secondary Register Offsets */}
            {OFFSET_ROWS.map((row, idx) => {
              const bgClass = row.tone === 'amber' ? 'bg-[#FEF6D8]' : 'bg-white';
              return (
                <tr key={row.offset}>
                  {idx === 0 && (
                    <td
                      rowSpan={OFFSET_ROWS.length}
                      className="border border-[#475569] px-1.5 py-1 font-mono font-semibold text-[#1E293B] bg-white align-middle text-center"
                    >
                      0x40011000
                    </td>
                  )}
                  <td className={`border border-[#475569] px-1.5 py-0.5 text-center font-mono ${bgClass}`}>
                    {row.offset}
                  </td>
                  <td className={`border border-[#475569] px-1.5 py-0.5 text-center font-mono font-semibold ${bgClass}`}>
                    {row.reg}
                  </td>
                  <td className={`border border-[#475569] px-1.5 py-0.5 text-[#1E293B] ${bgClass}`}>
                    {row.desc}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
