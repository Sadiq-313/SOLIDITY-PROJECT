// Frontend configuration — values .env se aati hain.
// Deploy ke baad VITE_CONTRACT_ADDRESS set karna zaroori hai,
// warna app "not deployed" dikhayega (koi fake data nahi dikhata).

export const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS || ''

export const SEPOLIA_CHAIN_ID = 11155111

export const OWNERS = [
  import.meta.env.VITE_OWNER_1 ||
    '0x061693d4b9A36f7b24D82a0D3DA667b419A8D9D5',
  import.meta.env.VITE_OWNER_2 ||
    '0xfeAAD0E2C64117D8eF89b3f20Da5b02266CBCd3f',
  // Teesra owner placeholder hai — deploy se pehle asal address set karo.
  import.meta.env.VITE_OWNER_3 || '',
].filter(Boolean)

export const REQUIRED_SIGNATURES = 2
