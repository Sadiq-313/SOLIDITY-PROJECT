// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/// @notice Minimal CCIP-style message shapes, self-defined to mirror
/// Chainlink CCIP's Client.EVM2AnyMessage without importing Chainlink.
struct EVMTokenAmount {
    address token;
    uint256 amount;
}

struct EVM2AnyMessage {
    bytes receiver; // abi.encode(address) for EVM destinations
    bytes data;
    EVMTokenAmount[] tokenAmounts;
    address feeToken; // address(0) = native, otherwise LINK
    bytes extraArgs;
}

interface IRouterClient {
    function getFee(uint64 destinationChainSelector, EVM2AnyMessage memory message)
        external
        view
        returns (uint256 fee);

    function ccipSend(uint64 destinationChainSelector, EVM2AnyMessage memory message)
        external
        returns (bytes32 messageId);
}

/// @title SadiqCCIPSender
/// @notice Sends ERC-20 tokens to another chain through a CCIP-style
/// router, paying the fee in LINK. The owner allowlists destination
/// chain selectors; senders approve this contract for the token amount
/// plus the LINK fee, and the router returns a message ID.
contract SadiqCCIPSender is Ownable {
    using SafeERC20 for IERC20;

    IRouterClient public immutable router;
    IERC20 public immutable linkToken;

    /// @notice Destination chain selectors the owner has allowlisted.
    mapping(uint64 => bool) public allowlistedDestinations;

    event DestinationChainAllowlisted(uint64 indexed chainSelector, bool allowed);
    event TokensSent(
        bytes32 indexed messageId,
        uint64 indexed destinationChainSelector,
        address receiver,
        address token,
        uint256 amount,
        uint256 fee
    );

    error SadiqCCIPSender__DestinationNotAllowlisted(uint64 chainSelector);
    error SadiqCCIPSender__ZeroAmount();
    error SadiqCCIPSender__ZeroReceiver();
    error SadiqCCIPSender__ZeroAddress();

    constructor(address router_, address linkToken_) Ownable(msg.sender) {
        if (router_ == address(0) || linkToken_ == address(0)) {
            revert SadiqCCIPSender__ZeroAddress();
        }
        router = IRouterClient(router_);
        linkToken = IERC20(linkToken_);
    }

    /// @notice Owner controls which destination chains are allowed.
    function allowlistDestinationChain(uint64 chainSelector, bool allowed) external onlyOwner {
        allowlistedDestinations[chainSelector] = allowed;
        emit DestinationChainAllowlisted(chainSelector, allowed);
    }

    /// @notice Ask the router what the LINK fee for this send would be.
    function quoteFee(
        uint64 destinationChainSelector,
        address receiver,
        address token,
        uint256 amount
    ) external view returns (uint256 fee) {
        return router.getFee(
            destinationChainSelector, _buildMessage(receiver, token, amount)
        );
    }

    /// @notice Send `amount` of `token` to `receiver` on the destination
    /// chain. Caller must approve this contract for `amount` of the token
    /// AND for the LINK fee (see quoteFee).
    /// @return messageId The router's ID for this cross-chain message.
    function sendTokens(
        uint64 destinationChainSelector,
        address receiver,
        address token,
        uint256 amount
    ) external returns (bytes32 messageId) {
        if (!allowlistedDestinations[destinationChainSelector]) {
            revert SadiqCCIPSender__DestinationNotAllowlisted(destinationChainSelector);
        }
        if (amount == 0) revert SadiqCCIPSender__ZeroAmount();
        if (receiver == address(0)) revert SadiqCCIPSender__ZeroReceiver();

        EVM2AnyMessage memory message = _buildMessage(receiver, token, amount);
        uint256 fee = router.getFee(destinationChainSelector, message);

        // Pull the tokens and the LINK fee from the sender.
        IERC20(token).safeTransferFrom(msg.sender, address(this), amount);
        linkToken.safeTransferFrom(msg.sender, address(this), fee);

        // Let the router pull both from this contract.
        IERC20(token).forceApprove(address(router), amount);
        linkToken.forceApprove(address(router), fee);

        messageId = router.ccipSend(destinationChainSelector, message);

        // The event must come after ccipSend because it carries the
        // message ID the router returns. No state changes after this
        // point, and the router is trusted CCIP infrastructure.
        // forge-lint: disable-next-line(reentrancy-events)
        emit TokensSent(messageId, destinationChainSelector, receiver, token, amount, fee);
    }

    function _buildMessage(address receiver, address token, uint256 amount)
        internal
        view
        returns (EVM2AnyMessage memory)
    {
        EVMTokenAmount[] memory tokenAmounts = new EVMTokenAmount[](1);
        tokenAmounts[0] = EVMTokenAmount({token: token, amount: amount});

        return EVM2AnyMessage({
            receiver: abi.encode(receiver),
            data: "",
            tokenAmounts: tokenAmounts,
            feeToken: address(linkToken),
            extraArgs: ""
        });
    }
}
