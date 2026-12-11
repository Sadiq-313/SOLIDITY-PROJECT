// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

// MockV3Aggregator — local testing ke liye fake Chainlink feed.
// Anvil par asal Chainlink feed nahi hota, is liye ye mock ETH ki
// qeemat khud set karne deta hai (demo mein $2000 rakha hai).
// Sepolia par is ki zaroorat nahi — wahan asal feed ka address
// constructor mein do.
contract MockV3Aggregator {
    uint8 public immutable decimals;
    uint256 public constant version = 4;
    int256 private s_answer;

    constructor(uint8 _decimals, int256 _initialAnswer) {
        decimals = _decimals;
        s_answer = _initialAnswer;
    }

    // Test ke darmiyan qeemat badalni ho to ye chalao
    function updateAnswer(int256 _answer) public {
        s_answer = _answer;
    }

    function latestRoundData()
        external
        view
        returns (
            uint80 roundId,
            int256 answer,
            uint256 startedAt,
            uint256 updatedAt,
            uint80 answeredInRound
        )
    {
        return (1, s_answer, block.timestamp, block.timestamp, 1);
    }
}