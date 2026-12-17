// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC20Burnable} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Burnable.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @title SadiqCoin (SDC)
/// @notice Bilkul naya ERC-20 token project.
/// Deploy par owner ko initial supply milti hai, owner ek fixed cap ke
/// andar mazeed mint kar sakta hai, aur har holder apne token burn
/// (khatam) kar sakta hai.
contract SadiqCoin is ERC20, ERC20Burnable, Ownable {
    /// @notice Total supply kabhi is se zyada nahi ho sakti (1 crore token).
    uint256 public constant MAX_SUPPLY = 10_000_000 ether;

    /// @notice Deploy ke waqt owner ko milne wali supply (10 lakh token).
    uint256 public constant INITIAL_SUPPLY = 1_000_000 ether;

    error SadiqCoin__CapExceeded();

    constructor() ERC20("Sadiq Coin", "SDC") Ownable(msg.sender) {
        _mint(msg.sender, INITIAL_SUPPLY);
    }

    /// @notice Sirf owner mint kar sakta hai, aur cap se zyada mint
    /// karne ki koshish revert ho jati hai.
    function mint(address to, uint256 amount) public onlyOwner {
        if (totalSupply() + amount > MAX_SUPPLY) {
            revert SadiqCoin__CapExceeded();
        }
        _mint(to, amount);
    }
}
