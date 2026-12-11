// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

// Chainlink AggregatorV3Interface ka woh hissa jo humein chahiye.
// Poora Chainlink package install karne ki bajaye interface yahan
// likh liya hai — ABI wahi hai, is liye Sepolia par ye asal
// Chainlink feed se hi baat karega, aur local par mock se.
interface AggregatorV3Interface {
    function decimals() external view returns (uint8);

    function version() external view returns (uint256);

    function latestRoundData()
        external
        view
        returns (
            uint80 roundId,
            int256 answer,
            uint256 startedAt,
            uint256 updatedAt,
            uint80 answeredInRound
        );
}