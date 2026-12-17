// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @notice Chainlink-style price feed mock with 8 decimals.
/// An ETH price of $2000 is stored as 2000_00000000.
contract MockPriceFeed {
    uint8 public constant decimals = 8;
    int256 private _answer;

    constructor(int256 initialAnswer) {
        _answer = initialAnswer;
    }

    function updateAnswer(int256 newAnswer) external {
        _answer = newAnswer;
    }

    function latestRoundData()
        external
        view
        returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound)
    {
        // forge-lint: disable-next-line(block-timestamp)
        return (1, _answer, block.timestamp, block.timestamp, 1);
    }
}
