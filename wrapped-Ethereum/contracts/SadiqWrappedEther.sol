// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @title SadiqWrappedEther (SWETH)
/// @notice Wrapped Ether: deposit ETH and receive SWETH tokens 1:1.
/// ETH itself is not an ERC-20 token, so DeFi contracts that only speak
/// ERC-20 cannot handle it directly. Wrapping turns ETH into a normal
/// ERC-20 token that can be transferred, approved and pooled like any
/// other token, and it can be unwrapped back to ETH at any time.
///
/// Invariant: totalSupply() always equals the ETH balance held by this
/// contract. Every SWETH in existence is backed by exactly 1 wei of ETH
/// locked here, because tokens are only minted against ETH received in
/// the same call and burned before ETH is sent back out.
contract SadiqWrappedEther is ERC20 {
    event Deposit(address indexed account, uint256 amount);
    event Withdrawal(address indexed account, uint256 amount);

    error SadiqWrappedEther__ZeroDeposit();
    error SadiqWrappedEther__ZeroWithdraw();
    error SadiqWrappedEther__EthTransferFailed();

    constructor() ERC20("Sadiq Wrapped Ether", "SWETH") {}

    /// @notice Wrap ETH: send ETH with the call, receive the same amount
    /// of SWETH (1 ETH = 1 SWETH, both use 18 decimals).
    function deposit() public payable {
        if (msg.value == 0) revert SadiqWrappedEther__ZeroDeposit();
        _mint(msg.sender, msg.value);
        emit Deposit(msg.sender, msg.value);
    }

    /// @notice Wrap ETH and credit the SWETH to another address.
    function depositTo(address account) public payable {
        if (msg.value == 0) revert SadiqWrappedEther__ZeroDeposit();
        _mint(account, msg.value);
        emit Deposit(account, msg.value);
    }

    /// @notice Plain ETH transfers to this contract wrap automatically.
    receive() external payable {
        deposit();
    }

    /// @notice Unwrap: burn `amount` SWETH and receive the same amount
    /// of ETH back.
    function withdraw(uint256 amount) public {
        if (amount == 0) revert SadiqWrappedEther__ZeroWithdraw();

        // Checks-effects-interactions: burn first (this also reverts if
        // the balance is too low), then send the ETH. If the send fails
        // the whole call reverts, so the burn is rolled back too and the
        // supply-equals-balance invariant can never break.
        _burn(msg.sender, amount);
        emit Withdrawal(msg.sender, amount);

        (bool success,) = msg.sender.call{value: amount}("");
        if (!success) revert SadiqWrappedEther__EthTransferFailed();
    }
}
