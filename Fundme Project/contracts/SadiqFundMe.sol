// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {AggregatorV3Interface} from "./AggregatorV3Interface.sol";
import {PriceConverter} from "./PriceConverter.sol";

error SadiqFundMe__NotOwner();

// SadiqFundMe — crowdfunding contract.
// Log ETH bhejte hain (kam se kam $5 ki value, Chainlink price feed
// se check hoti hai), owner saara ETH withdraw kar sakta hai.
//
// Price feed constructor mein aata hai (hardcoded nahi) — is liye
// yehi contract Anvil par mock feed ke saath aur Sepolia par asal
// Chainlink feed (0x694AA1769357215DE4FAC081bf1f309aDC325306)
// ke saath, dono jagah chalta hai.
contract SadiqFundMe {
    using PriceConverter for uint256;

    mapping(address => uint256) private s_addressToAmountFunded;
    address[] private s_funders;

    address private immutable i_owner;
    uint256 public constant MINIMUM_USD = 5 * 10 ** 18;
    AggregatorV3Interface private s_priceFeed;

    event Funded(address indexed funder, uint256 amount);
    event Withdrawn(address indexed owner, uint256 amount);

    constructor(address priceFeed) {
        require(priceFeed != address(0), "zero address");
        i_owner = msg.sender;
        s_priceFeed = AggregatorV3Interface(priceFeed);
    }

    // ETH bhejo — value $5 se kam hui to revert.
    // msg.value.getConversionRate(...) PriceConverter ki wajah se
    // likh sakte hain (using PriceConverter for uint256).
    function fund() public payable {
        require(
            msg.value.getConversionRate(s_priceFeed) >= MINIMUM_USD,
            "You need to spend more ETH!"
        );
        s_addressToAmountFunded[msg.sender] += msg.value;
        s_funders.push(msg.sender);
        emit Funded(msg.sender, msg.value);
    }

    modifier onlyOwner() {
        if (msg.sender != i_owner) revert SadiqFundMe__NotOwner();
        _;
    }

    // Saara balance owner ko — pehle sab funders ka record saaf,
    // phir low-level call() se ETH bhejna (Assignment 11 wali cheez).
    function withdraw() public onlyOwner {
        for (
            uint256 funderIndex = 0;
            funderIndex < s_funders.length;
            funderIndex++
        ) {
            address funder = s_funders[funderIndex];
            s_addressToAmountFunded[funder] = 0;
        }
        s_funders = new address[](0);

        uint256 amount = address(this).balance;
        // Event call se pehle — call fail hua to require sab revert
        // kar dega, event bhi nahi bachega.
        emit Withdrawn(msg.sender, amount);
        (bool callSuccess, ) = payable(msg.sender).call{value: amount}("");
        require(callSuccess, "Call failed");
    }

    // withdraw() ka gas-bachane wala version — funders ki list pehle
    // memory mein copy kar lete hain, taake loop mein baar baar
    // storage na parhna pare.
    function cheaperWithdraw() public onlyOwner {
        address[] memory funders = s_funders;
        for (
            uint256 funderIndex = 0;
            funderIndex < funders.length;
            funderIndex++
        ) {
            address funder = funders[funderIndex];
            s_addressToAmountFunded[funder] = 0;
        }
        s_funders = new address[](0);

        uint256 amount = address(this).balance;
        // Event call se pehle — call fail hua to require sab revert
        // kar dega, event bhi nahi bachega.
        emit Withdrawn(msg.sender, amount);
        (bool callSuccess, ) = payable(msg.sender).call{value: amount}("");
        require(callSuccess, "Call failed");
    }

    // Seedha ETH bhejne par bhi fund() chal jata hai —
    // minimum USD wali shart phir bhi laagu hoti hai.
    receive() external payable {
        fund();
    }

    fallback() external payable {
        fund();
    }

    function getAddressToAmountFunded(address fundingAddress)
        public
        view
        returns (uint256)
    {
        return s_addressToAmountFunded[fundingAddress];
    }

    function getFunder(uint256 index) public view returns (address) {
        return s_funders[index];
    }

    function getOwner() public view returns (address) {
        return i_owner;
    }

    function getVersion() public view returns (uint256) {
        return s_priceFeed.version();
    }
}