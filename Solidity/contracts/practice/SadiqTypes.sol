// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title SadiqTypes
/// @notice Practice contract for Solidity's everyday data types:
/// bool, address, string, bytes32, arrays, mappings and structs.
contract SadiqTypes {
    // --- Simple value types ---

    /// @notice bool: true or false. Defaults to false.
    bool public isReady = true;

    /// @notice address: a 20-byte account or contract address.
    /// msg.sender is the address that called the current function.
    address public owner;

    /// @notice string: variable-length text. Stored on-chain, so keep
    /// strings short - long text is expensive.
    string public greeting = "Assalamualaikum";

    /// @notice bytes32: a fixed 32-byte value. Hashes (like keccak256
    /// output) are bytes32, and it is also a cheap way to store short
    /// fixed labels.
    bytes32 public label = keccak256("sadiq-types");

    // --- Array ---

    /// @notice A dynamic array of numbers: it grows as you push.
    uint256[] public numbers;

    // --- Mapping ---

    /// @notice A mapping is a key => value store, like a dictionary.
    /// Here: each address has a score. Reading a key that was never
    /// set returns the default value (0 for uint256).
    mapping(address => uint256) public scores;

    // --- Struct ---

    /// @notice A struct groups related fields into one custom type.
    struct Profile {
        string name;
        uint256 age;
        bool exists;
    }

    /// @notice Each address can have one profile.
    mapping(address => Profile) public profiles;

    constructor() {
        owner = msg.sender;
    }

    // --- bool / string setters ---

    function setReady(bool ready) external {
        isReady = ready;
    }

    function setGreeting(string calldata newGreeting) external {
        greeting = newGreeting;
    }

    // --- Array functions ---

    /// @notice Append a number to the end of the array.
    function pushNumber(uint256 number) external {
        numbers.push(number);
    }

    /// @notice Read the number at an index. Reverts if out of bounds.
    function getNumber(uint256 index) external view returns (uint256) {
        return numbers[index];
    }

    /// @notice How many numbers are stored.
    function numbersLength() external view returns (uint256) {
        return numbers.length;
    }

    // --- Mapping functions ---

    /// @notice Set the caller's score.
    function setMyScore(uint256 score) external {
        scores[msg.sender] = score;
    }

    /// @notice Read any address's score (0 if never set).
    function getScore(address user) external view returns (uint256) {
        return scores[user];
    }

    // --- Struct functions ---

    /// @notice Create or overwrite the caller's profile.
    function setMyProfile(string calldata name, uint256 age) external {
        profiles[msg.sender] = Profile({name: name, age: age, exists: true});
    }

    /// @notice Read any address's profile.
    function getProfile(address user)
        external
        view
        returns (string memory name, uint256 age, bool exists)
    {
        Profile storage profile = profiles[user];
        return (profile.name, profile.age, profile.exists);
    }
}
