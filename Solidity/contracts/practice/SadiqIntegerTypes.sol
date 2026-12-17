// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title SadiqIntegerTypes
/// @notice Practice contract for Solidity integer types.
/// Integers come in two families:
///   - uint: unsigned, only zero and positive numbers (uint8 ... uint256)
///   - int:  signed, negative and positive numbers (int8 ... int256)
/// The number after uint/int is the size in bits. A uint8 holds 0..255,
/// a uint256 holds an astronomically large range. Plain `uint` is
/// shorthand for uint256, and plain `int` is shorthand for int256.
/// Since Solidity 0.8, arithmetic that overflows or underflows reverts
/// automatically instead of silently wrapping around.
contract SadiqIntegerTypes {
    // One small unsigned integer: 8 bits, range 0 to 255.
    uint8 public smallNumber = 200;

    // The default big unsigned integer: 256 bits.
    uint256 public bigNumber = 1_000_000;

    // A signed integer: can go below zero.
    int256 public signedNumber = -42;

    /// @notice Largest value a uint8 can hold: 255.
    function maxUint8() public pure returns (uint8) {
        return type(uint8).max;
    }

    /// @notice Smallest value a uint8 can hold: always 0.
    function minUint8() public pure returns (uint8) {
        return type(uint8).min;
    }

    /// @notice Largest value a uint256 can hold (2**256 - 1).
    function maxUint256() public pure returns (uint256) {
        return type(uint256).max;
    }

    /// @notice Range of int256: from -(2**255) to 2**255 - 1.
    function int256Range() public pure returns (int256 min, int256 max) {
        return (type(int256).min, type(int256).max);
    }

    /// @notice Add two uint256 values. Reverts automatically on overflow
    /// (Solidity 0.8+ checked arithmetic) - no SafeMath library needed.
    function add(uint256 a, uint256 b) public pure returns (uint256) {
        return a + b;
    }

    /// @notice Subtract: reverts if b is bigger than a (underflow).
    function subtract(uint256 a, uint256 b) public pure returns (uint256) {
        return a - b;
    }

    /// @notice Add to the small uint8. Try addToSmall(100): 200 + 100 = 300
    /// does not fit in a uint8, so the call reverts. That is overflow
    /// protection doing its job.
    function addToSmall(uint8 amount) public {
        smallNumber += amount;
    }

    /// @notice Signed arithmetic can cross zero freely.
    function addSigned(int256 a, int256 b) public pure returns (int256) {
        return a + b;
    }
}
