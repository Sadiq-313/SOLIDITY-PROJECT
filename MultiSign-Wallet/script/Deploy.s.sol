// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Script.sol";
import "../contracts/MultiSigWallet.sol";

/// @notice MultiSigWallet deploy script (Sepolia ya local network).
/// Owners environment variables se aate hain:
///   OWNER_1 — default: 0x061693d4b9A36f7b24D82a0D3DA667b419A8D9D5
///   OWNER_2 — default: 0xfeAAD0E2C64117D8eF89b3f20Da5b02266CBCd3f
///   OWNER_3 — ZAROORI: placeholder hai, deploy se pehle set karna hai.
/// Chalao:
///   OWNER_3=0x... forge script script/Deploy.s.sol --rpc-url $SEPOLIA_RPC_URL --broadcast
contract DeployMultiSigWallet is Script {
    function run() external returns (MultiSigWallet wallet) {
        address owner1 = vm.envOr(
            "OWNER_1",
            address(0x061693d4b9A36f7b24D82a0D3DA667b419A8D9D5)
        );
        address owner2 = vm.envOr(
            "OWNER_2",
            address(0xfeAAD0E2C64117D8eF89b3f20Da5b02266CBCd3f)
        );
        // Teesra owner placeholder hai — bina is ke deploy nahi hoga,
        // taake ghalti se koi ghalat address owner na ban jaye.
        address owner3 = vm.envAddress("OWNER_3");

        require(owner1 != address(0), "OWNER_1 zero address");
        require(owner2 != address(0), "OWNER_2 zero address");
        require(owner3 != address(0), "OWNER_3 zero address");
        require(
            owner1 != owner2 && owner1 != owner3 && owner2 != owner3,
            "Owners must be different"
        );

        vm.startBroadcast();
        wallet = new MultiSigWallet([owner1, owner2, owner3]);
        vm.stopBroadcast();

        console.log("MultiSigWallet deployed:", address(wallet));
        console.log("Owner 1:", owner1);
        console.log("Owner 2:", owner2);
        console.log("Owner 3:", owner3);
        console.log("Required signatures: 2 of 3");
    }
}
