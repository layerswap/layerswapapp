import { motion } from 'framer-motion';
import { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Wallet, QrCode, Info } from 'lucide-react';

const HeroMagentaGraphic = ({ className }: { className?: string }) => {
  // The back card is hidden below `sm`, so on mobile the front card must drop
  // its stacking offset and sit centered on its own.
  const [stacked, setStacked] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 640px)');
    const apply = () => setStacked(mq.matches);
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);

  return (
    <div className={`relative w-full max-w-[500px] lg:max-w-[560px] aspect-[3/4] sm:aspect-[4/5] lg:aspect-[4/5] rounded-[32px] overflow-hidden shadow-2xl flex items-center justify-center ${className || ''}`}>
      
      {/* Stunning Soft Artwork Background V5 */}
      <div 
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/images/hero-bg-v5.png')" }}
      >
      </div>

      {/* Widget Screenshot 2: Deposit Options (BACK card) */}
      <motion.div 
        initial={{ opacity: 0, x: -10, y: -10, scale: 0.85 }}
        animate={{ opacity: 0.6, x: -35, y: -15, scale: 0.88 }}
        transition={{ delay: 0.2, duration: 1, ease: [0.16, 1, 0.3, 1] }}
        className="absolute z-10 w-[350px] bg-[#131823] rounded-[24px] shadow-2xl pb-4 font-sans text-white hidden sm:block"
      >
         <div className="p-5 pb-3">
            <div className="text-[18px] font-semibold tracking-tight text-white mb-6">Deposit</div>
            <div className="text-[13px] text-gray-400 font-medium mb-2">Choose how to fund this deposit</div>
         </div>
         
         <div className="space-y-1.5 px-3">
            <div className="flex items-center justify-between p-3 bg-[#1A2233] rounded-[16px]">
                <div className="flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-[10px] bg-[#14161B] flex items-center justify-center text-orange-500 shadow-sm">
                        <img src="https://upload.wikimedia.org/wikipedia/commons/3/36/MetaMask_Fox.svg" className="w-6 h-6 object-contain" alt="Metamask" />
                    </div>
                    <div>
                        <div className="font-medium text-[15px] text-white">Wallet transfer</div>
                        <div className="text-[13px] text-[#8C9BB3] mt-0.5 font-normal">Connected • 0xb20...7c31</div>
                    </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#8C9BB3]" />
            </div>
            
            <div className="flex items-center justify-between p-3 bg-[#1A2233] rounded-[16px]">
                <div className="flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-[10px] bg-[#14161B] flex items-center justify-center text-white shadow-sm">
                        <QrCode size={18} strokeWidth={2} className="text-gray-200" />
                    </div>
                    <div>
                        <div className="font-medium text-[15px] text-white">Deposit address</div>
                        <div className="text-[13px] text-[#8C9BB3] mt-0.5 font-normal">Send from any wallet or CEX</div>
                    </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#8C9BB3]" />
            </div>
            
            <div className="flex items-center justify-between p-3 bg-[#1A2233] rounded-[16px]">
                <div className="flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-[10px] bg-[#14161B] flex items-center justify-center shadow-sm p-1">
                        <img src="https://cdn.layerswap.io/layerswap/networks/hyperliquid_mainnet.png" alt="Hyperliquid" className="w-full h-full object-contain rounded-md" />
                    </div>
                    <div>
                        <div className="font-medium text-[15px] text-white">Deposit from Hyperliquid</div>
                        <div className="text-[13px] text-[#8C9BB3] mt-0.5 font-normal">Balance: 0.008986 USDC</div>
                    </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#8C9BB3]" />
            </div>
            
            <div className="flex items-center justify-between p-3 bg-[#1A2233] rounded-[16px]">
                <div className="flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-[10px] bg-[#14161B] flex items-center justify-center shadow-sm">
                        <div className="w-6 h-6 bg-[#2563EB] rounded-full flex items-center justify-center text-white font-bold text-sm">P</div>
                    </div>
                    <div>
                        <div className="font-medium text-[15px] text-white">Deposit from Polymarket</div>
                        <div className="text-[13px] text-[#8C9BB3] mt-0.5 font-normal">Coming soon</div>
                    </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#8C9BB3]" />
            </div>
            
            <div className="flex items-center justify-between p-3 bg-[#1A2233] rounded-[16px]">
                <div className="flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-[10px] bg-[#14161B] flex items-center justify-center shadow-sm">
                        <Wallet size={18} strokeWidth={2} className="text-gray-200" />
                    </div>
                    <div>
                        <div className="font-medium text-[15px] text-white">More wallets</div>
                        <div className="text-[13px] text-[#8C9BB3] mt-0.5 font-normal">Use MetaMask, Phantom and more</div>
                    </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#8C9BB3]" />
            </div>
         </div>
      </motion.div>

      {/* Widget Screenshot 1: Token List (FRONT card) */}
      <motion.div
        initial={{ opacity: 0, x: 10, y: 10, scale: 0.9 }}
        animate={{ opacity: 1, x: stacked ? 25 : 0, y: stacked ? 35 : 0, scale: stacked ? 0.95 : 1 }}
        transition={{ delay: 0.4, duration: 1, ease: [0.16, 1, 0.3, 1] }}
        className="absolute z-20 w-[300px] sm:w-[350px] bg-[#131823] rounded-[24px] shadow-[0_30px_80px_-15px_rgba(0,0,0,1)] pb-4 font-sans text-white"
      >
        <div className="flex items-center gap-2 mb-2 text-[16px] font-semibold p-5 pb-4 text-white">
           <ChevronLeft className="w-5 h-5 text-[#8C9BB3] -ml-1 cursor-pointer hover:text-white transition-colors" /> Deposit
        </div>
        <div className="space-y-1 px-3">
          
          <div className="flex items-center justify-between p-3 rounded-[14px] bg-[#1c2230] cursor-pointer">
            <div className="flex items-center gap-3">
              <div className="relative w-10 h-10">
                  <div className="w-full h-full rounded-full flex items-center justify-center text-white overflow-hidden">
                     <img src="https://cdn.layerswap.io/layerswap/currencies/eth.png" alt="ETH" className="w-full h-full object-cover" />
                  </div>
                  <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-[#1c2230] rounded-full flex items-center justify-center text-[8px] font-bold text-white shadow-sm overflow-hidden">
                      <img src="https://cdn.layerswap.io/layerswap/networks/ethereum_mainnet.png" alt="Ethereum" className="w-full h-full object-cover" />
                  </div>
              </div>
              <div>
                 <div className="font-medium text-[15px] leading-tight text-white">ETH</div>
                 <div className="text-[13px] text-[#8C9BB3] mt-0.5 flex items-center gap-1">Ethereum • ETH <Info className="w-3 h-3 text-[#8C9BB3]/60" /></div>
              </div>
            </div>
            <div className="text-right">
              <div className="font-medium text-[15px] leading-tight text-white">$4.86</div>
              <div className="text-[13px] text-[#8C9BB3] mt-0.5">0.00308508</div>
            </div>
          </div>
          
          <div className="flex items-center justify-between p-3 rounded-[14px] hover:bg-[#1c2230] cursor-pointer transition-colors">
            <div className="flex items-center gap-3">
              <div className="relative w-10 h-10">
                  <div className="w-full h-full rounded-full flex items-center justify-center text-white overflow-hidden">
                     <img src="https://cdn.layerswap.io/layerswap/currencies/usdc.png" alt="USDC" className="w-full h-full object-cover" />
                  </div>
                  <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-[#1c2230] rounded-full flex items-center justify-center text-[8px] font-bold overflow-hidden">
                      <img src="https://cdn.layerswap.io/layerswap/networks/hyperliquid_mainnet.png" alt="Hyperliquid" className="w-full h-full object-cover" />
                  </div>
              </div>
              <div>
                 <div className="font-medium text-[15px] leading-tight text-white">USDC</div>
                 <div className="text-[13px] text-[#8C9BB3] mt-0.5">Hyperliquid</div>
              </div>
            </div>
            <div className="text-right">
              <div className="font-medium text-[15px] leading-tight text-white">$3.65</div>
              <div className="text-[13px] text-[#8C9BB3] mt-0.5">3.654409</div>
            </div>
          </div>

          <div className="flex items-center justify-between p-3 rounded-[14px] hover:bg-[#1c2230] cursor-pointer transition-colors">
            <div className="flex items-center gap-3">
              <div className="relative w-10 h-10">
                  <div className="w-full h-full rounded-full flex items-center justify-center text-white overflow-hidden">
                     <img src="https://cdn.layerswap.io/layerswap/currencies/pol.png" alt="POL" className="w-full h-full object-cover" />
                  </div>
                  <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-[#1c2230] rounded-full flex items-center justify-center text-[8px] font-bold text-white overflow-hidden">
                      <img src="https://cdn.layerswap.io/layerswap/networks/polygon_mainnet.png" alt="Polygon" className="w-full h-full object-cover" />
                  </div>
              </div>
              <div>
                 <div className="font-medium text-[15px] leading-tight text-white">POL</div>
                 <div className="text-[13px] text-[#8C9BB3] mt-0.5">Polygon</div>
              </div>
            </div>
            <div className="text-right">
              <div className="font-medium text-[15px] leading-tight text-white">$3.59</div>
              <div className="text-[13px] text-[#8C9BB3] mt-0.5">51.21759367</div>
            </div>
          </div>

          <div className="flex items-center justify-between p-3 rounded-[14px] hover:bg-[#1c2230] cursor-pointer transition-colors">
            <div className="flex items-center gap-3">
              <div className="relative w-10 h-10">
                  <div className="w-full h-full rounded-full flex items-center justify-center text-white overflow-hidden">
                     <img src="https://cdn.layerswap.io/layerswap/currencies/usdc.png" alt="USDC" className="w-full h-full object-cover" />
                  </div>
                  <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-[#1c2230] rounded-full flex items-center justify-center text-[8px] font-bold text-white overflow-hidden">
                      <img src="https://cdn.layerswap.io/layerswap/networks/ethereum_mainnet.png" alt="Ethereum" className="w-full h-full object-cover" />
                  </div>
              </div>
              <div>
                 <div className="font-medium text-[15px] leading-tight text-white">USDC</div>
                 <div className="text-[13px] text-[#8C9BB3] mt-0.5">Ethereum</div>
              </div>
            </div>
            <div className="text-right">
              <div className="font-medium text-[15px] leading-tight text-white">$3.15</div>
              <div className="text-[13px] text-[#8C9BB3] mt-0.5">3.150468</div>
            </div>
          </div>
          
        </div>
      </motion.div>

    </div>
  )
}

export default HeroMagentaGraphic;
