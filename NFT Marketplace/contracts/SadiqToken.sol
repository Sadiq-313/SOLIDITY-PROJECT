// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/// @title SadiqToken
/// @notice The ERC-20 utility token for the SADIQ marketplace.
/// @dev 500,000 SDQ are minted once, to the deployer, at deployment time.
contract SadiqToken is ERC20, Ownable {
    uint256 public constant INITIAL_SUPPLY = 500_000;

    constructor() ERC20("Sadiq Token", "SDQ") Ownable(msg.sender) {
        _mint(msg.sender, INITIAL_SUPPLY * 10 ** decimals());
    }
}
