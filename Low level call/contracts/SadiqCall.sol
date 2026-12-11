// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

// SadiqCall — low-level call() ke 4 tareeqay:
// 1) Sirf ETH bhejna (empty data)
// 2) Function call karna (encoded data, ETH ke baghair)
// 3) ETH + function call ek saath (payable function)
// 4) call() se value parhna (returned bytes decode karna)
//
// call() interface import kiye baghair kisi bhi contract ko call kar
// sakta hai, lekin success khud check karna parta hai — normal call
// ki tarah ye khud revert nahi hota, (bool success, bytes data)
// return karta hai.
contract SadiqCall {
    // 1) Sirf ETH bhejna — data khaali hai, is liye Receiver ka
    //    receive() chalta hai.
    //    (ETH caller ke diye hue address par bhejna hi is demo ka
    //    maqsad hai, is liye arbitrary-send-eth warning band hai.)
    function sendEth(address payable to) public payable returns (bool) {
        require(to != address(0), "zero address");
        // forge-lint: disable-next-line(arbitrary-send-eth)
        (bool success, ) = to.call{value: msg.value}("");
        require(success, "ETH send fail");
        return success;
    }

    // 2a) setNumber(uint256) ko call() se call karna.
    //     Function ka data abi.encodeWithSignature se khud banana parta hai.
    function callSetNumber(address receiver, uint256 _number)
        public
        returns (bool)
    {
        require(receiver != address(0), "zero address");
        bytes memory data = abi.encodeWithSignature(
            "setNumber(uint256)",
            _number
        );
        (bool success, ) = receiver.call(data);
        require(success, "call fail");
        return success;
    }

    // 2b) setMessage(string) ko call() se call karna.
    function callSetMessage(address receiver, string memory _message)
        public
        returns (bool)
    {
        require(receiver != address(0), "zero address");
        bytes memory data = abi.encodeWithSignature(
            "setMessage(string)",
            _message
        );
        (bool success, ) = receiver.call(data);
        require(success, "call fail");
        return success;
    }

    // 3) ETH + function call ek saath — deposit() payable hai,
    //    is liye call{value: ...} ke saath data bhi gaya.
    function callDeposit(address receiver) public payable returns (bool) {
        require(receiver != address(0), "zero address");
        bytes memory data = abi.encodeWithSignature("deposit()");
        // forge-lint: disable-next-line(arbitrary-send-eth)
        (bool success, ) = receiver.call{value: msg.value}(data);
        require(success, "deposit call fail");
        return success;
    }

    // 4) call() se value parhna — number() ka returned data
    //    bytes mein aata hai, abi.decode se uint256 banta hai.
    function callGetNumber(address receiver) public returns (uint256) {
        require(receiver != address(0), "zero address");
        bytes memory data = abi.encodeWithSignature("number()");
        (bool success, bytes memory result) = receiver.call(data);
        require(success, "call fail");
        return abi.decode(result, (uint256));
    }
}