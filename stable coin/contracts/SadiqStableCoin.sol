// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @title SadiqStableCoin (SSUSD)
/// @notice The stablecoin issued by the Sadiq engine. The engine proxy
/// owns this token, so only the engine can mint. To burn, the engine
/// first pulls tokens from the user with transferFrom (allowance
/// pattern) and then burns from its own balance.
contract SadiqStableCoin is ERC20, Ownable {
    error SadiqStableCoin__ZeroAmount();

    constructor() ERC20("Sadiq Stable Dollar", "SSUSD") Ownable(msg.sender) {}

    function mint(address to, uint256 amount) external onlyOwner {
        if (amount == 0) revert SadiqStableCoin__ZeroAmount();
        _mint(to, amount);
    }

    /// @notice Burns from the caller's (the engine's) own balance.
    function burn(uint256 amount) external onlyOwner {
        if (amount == 0) revert SadiqStableCoin__ZeroAmount();
        _burn(msg.sender, amount);
    }
}
