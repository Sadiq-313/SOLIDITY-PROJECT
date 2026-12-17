// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title SadiqLogic
/// @notice The logic contract. Its code is meant to run through a
/// proxy with delegatecall, so when the proxy delegates a call here,
/// these functions read and write the PROXY's storage, and
/// msg.sender is still the original caller.
contract SadiqLogic {
    // Storage layout - the proxy must declare the same variables in
    // the same order, or delegatecall writes land in the wrong slots.
    uint256 public number;
    string public message;
    address public lastCaller;

    event NumberSet(uint256 number, address caller);
    event MessageSet(string message, address caller);

    function setNumber(uint256 newNumber) public {
        number = newNumber;
        lastCaller = msg.sender;
        emit NumberSet(newNumber, msg.sender);
    }

    function setMessage(string memory newMessage) public {
        message = newMessage;
        lastCaller = msg.sender;
        emit MessageSet(newMessage, msg.sender);
    }
}
