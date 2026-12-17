// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @title BridgeToken (SBT)
/// @notice ERC-20 token deployed on both chains of the bridge.
/// Only authorized bridge contracts (set by the owner) can mint new
/// tokens or burn tokens from an account. Regular users cannot mint,
/// which is what keeps the two chains' supplies in sync: tokens are
/// burned on the source chain and minted on the destination chain.
contract BridgeToken is ERC20, Ownable {
    /// @notice Contracts allowed to mint and burn (the bridges).
    mapping(address => bool) public authorizedBridges;

    event BridgeAuthorizationUpdated(address indexed bridge, bool authorized);

    error BridgeToken__NotAuthorizedBridge();

    constructor(uint256 initialSupply) ERC20("Sadiq Bridge Token", "SBT") Ownable(msg.sender) {
        if (initialSupply > 0) {
            _mint(msg.sender, initialSupply);
        }
    }

    modifier onlyBridgeOrOwner() {
        if (!authorizedBridges[msg.sender] && msg.sender != owner()) {
            revert BridgeToken__NotAuthorizedBridge();
        }
        _;
    }

    /// @notice Authorize or deauthorize a bridge contract.
    function setBridge(address bridge, bool authorized) external onlyOwner {
        // The access-control change IS logged, by the event right here;
        // the lint does not credit an emit before the assignment.
        emit BridgeAuthorizationUpdated(bridge, authorized);
        // forge-lint: disable-next-line(missing-events-access-control)
        authorizedBridges[bridge] = authorized;
    }

    /// @notice Mint new tokens. Only an authorized bridge (destination
    /// side, completing a transfer) or the owner can call this.
    function mint(address to, uint256 amount) external onlyBridgeOrOwner {
        _mint(to, amount);
    }

    /// @notice Burn tokens from an account. Only an authorized bridge
    /// (source side, starting a transfer) or the owner can call this.
    /// The bridge only ever burns the tokens of the user who called
    /// bridgeTokens(), so no allowance is involved.
    function burnFromAccount(address from, uint256 amount) external onlyBridgeOrOwner {
        _burn(from, amount);
    }
}
