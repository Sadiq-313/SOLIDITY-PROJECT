// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title SadiqLogicV2
/// @notice Upgraded logic: same storage layout as SadiqLogic, plus new
/// functions. Pointing the proxy at this contract "upgrades" the
/// proxy while its stored number and message stay where they are.
contract SadiqLogicV2 {
    // Same layout as SadiqLogic - do not reorder.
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

    /// @notice New in V2: increase the stored number by one.
    function increment() public {
        number += 1;
        lastCaller = msg.sender;
        emit NumberSet(number, msg.sender);
    }

    /// @notice New in V2: double the stored number.
    function doubleNumber() public {
        number *= 2;
        lastCaller = msg.sender;
        emit NumberSet(number, msg.sender);
    }
}
