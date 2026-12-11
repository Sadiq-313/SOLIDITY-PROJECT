// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

// Receiver contract — isay SadiqCall low-level call() se call karega.
// Is ki storage (number, message) Receiver ke andar change hoti hai,
// kyunke call() mein code target contract ke context mein chalta hai.
//
// Note: asal contract mein withdraw() hona chahiye, warna ETH hamesha
// ke liye lock ho jata hai. Ye demo hai (Anvil ka test ETH), is liye
// jaan boojh kar nahi banaya.
// forge-lint: disable-next-line(locked-ether)
contract SadiqReceiver {
    uint256 public number;
    string public message;

    // deposit() ke liye — kis ne bheja aur total kitna aaya
    address public lastSender;
    uint256 public totalReceived;

    function setNumber(uint256 _number) public {
        number = _number;
    }

    function setMessage(string memory _message) public {
        message = _message;
    }

    // Payable function — call() se ETH + data ek saath bhejne ka demo.
    // Yahan msg.sender SadiqCall contract hoga, user nahi —
    // call() mein msg.sender caller contract hota hai.
    function deposit() public payable {
        lastSender = msg.sender;
        totalReceived += msg.value;
    }

    // Plain ETH transfer (empty data) accept karne ke liye
    receive() external payable {}
}