// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {EVM2AnyMessage, IRouterClient} from "../SadiqCCIPSender.sol";

/// @notice Local stand-in for a Chainlink CCIP router. It charges a
/// fixed LINK fee, pulls the tokens + fee from the caller, and
/// simulates destination delivery by crediting a receiver balance
/// ledger. This makes the full cross-chain flow testable on Anvil
/// without real CCIP.
contract MockCCIPRouter is IRouterClient {
    using SafeERC20 for IERC20;

    /// @notice Fixed fee per message: 0.01 LINK.
    uint256 public constant FEE = 0.01 ether;

    uint256 private _messageCounter;

    /// @notice Simulated destination balances: receiver => token => amount.
    mapping(address => mapping(address => uint256)) public receivedBalances;

    /// @notice Every message this router "delivered".
    mapping(bytes32 => bool) public deliveredMessages;

    event MockMessageDelivered(
        bytes32 indexed messageId,
        uint64 indexed destinationChainSelector,
        address receiver,
        address token,
        uint256 amount,
        uint256 fee
    );

    function getFee(uint64, EVM2AnyMessage memory) external pure returns (uint256) {
        return FEE;
    }

    function ccipSend(uint64 destinationChainSelector, EVM2AnyMessage memory message)
        external
        returns (bytes32 messageId)
    {
        address receiver = abi.decode(message.receiver, (address));

        // Pull the LINK fee.
        IERC20(message.feeToken).safeTransferFrom(msg.sender, address(this), FEE);

        // Pull each token amount and credit the receiver's simulated
        // destination balance.
        address firstToken = address(0);
        uint256 firstAmount = 0;
        for (uint256 i = 0; i < message.tokenAmounts.length; i++) {
            address token = message.tokenAmounts[i].token;
            uint256 amount = message.tokenAmounts[i].amount;
            IERC20(token).safeTransferFrom(msg.sender, address(this), amount);
            receivedBalances[receiver][token] += amount;
            if (i == 0) {
                firstToken = token;
                firstAmount = amount;
            }
        }

        _messageCounter++;
        messageId = keccak256(
            abi.encode(_messageCounter, msg.sender, receiver, firstToken, firstAmount)
        );
        deliveredMessages[messageId] = true;

        emit MockMessageDelivered(
            messageId, destinationChainSelector, receiver, firstToken, firstAmount, FEE
        );
    }
}
