// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Initializable} from "@openzeppelin/contracts/proxy/utils/Initializable.sol";
import {UUPSUpgradeable} from "@openzeppelin/contracts/proxy/utils/UUPSUpgradeable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title SadiqEscrowV1
/// @notice Escrow for a buyer, a seller and an arbitrator, behind a
/// UUPS proxy. The buyer creates a deal and deposits ETH into the
/// contract, the seller accepts, and the buyer releases the funds
/// when the work is done. If there is a problem, either side can
/// raise a dispute and the arbitrator decides who gets paid. The
/// seller can also refund the buyer directly.
contract SadiqEscrowV1 is Initializable, UUPSUpgradeable, ReentrancyGuard {
    enum DealState {
        Created,
        Funded,
        Accepted,
        Released,
        Refunded,
        Disputed,
        Resolved
    }

    struct Deal {
        address buyer;
        address seller;
        address arbitrator;
        uint256 amount;
        DealState state;
    }

    address public owner;
    uint256 public dealCount;
    mapping(uint256 dealId => Deal) internal s_deals;

    event DealCreated(
        uint256 indexed dealId, address indexed buyer, address indexed seller, address arbitrator, uint256 amount
    );
    event DealFunded(uint256 indexed dealId, uint256 amount);
    event DealAccepted(uint256 indexed dealId);
    event FundsReleased(uint256 indexed dealId, address indexed seller, uint256 amount);
    event BuyerRefunded(uint256 indexed dealId, address indexed buyer, uint256 amount);
    event DisputeRaised(uint256 indexed dealId, address indexed raisedBy);
    event DisputeResolved(uint256 indexed dealId, address indexed paidTo, uint256 amount);

    error SadiqEscrow__NotOwner();
    error SadiqEscrow__ZeroAddress();
    error SadiqEscrow__ZeroAmount();
    error SadiqEscrow__DealNotFound(uint256 dealId);
    error SadiqEscrow__NotBuyer();
    error SadiqEscrow__NotSeller();
    error SadiqEscrow__NotArbitrator();
    error SadiqEscrow__NotParty();
    error SadiqEscrow__WrongState(DealState current);
    error SadiqEscrow__WrongDepositAmount(uint256 expected, uint256 sent);
    error SadiqEscrow__PaymentFailed();
    error SadiqEscrow__SameParty();

    modifier onlyOwner() {
        if (msg.sender != owner) revert SadiqEscrow__NotOwner();
        _;
    }

    /// @dev Lock the implementation; only the proxy gets initialized.
    constructor() {
        _disableInitializers();
    }

    function initialize(address owner_) public initializer {
        if (owner_ == address(0)) revert SadiqEscrow__ZeroAddress();
        owner = owner_;
    }

    /////////////////////////
    // Deal flow           //
    /////////////////////////

    /// @notice Buyer creates a deal. Returns the new deal id.
    function createDeal(address seller, address arbitrator, uint256 amount) external returns (uint256 dealId) {
        if (seller == address(0) || arbitrator == address(0)) revert SadiqEscrow__ZeroAddress();
        if (amount == 0) revert SadiqEscrow__ZeroAmount();
        if (seller == msg.sender || arbitrator == msg.sender || seller == arbitrator) {
            revert SadiqEscrow__SameParty();
        }

        dealId = dealCount++;
        s_deals[dealId] = Deal({
            buyer: msg.sender,
            seller: seller,
            arbitrator: arbitrator,
            amount: amount,
            state: DealState.Created
        });
        emit DealCreated(dealId, msg.sender, seller, arbitrator, amount);
    }

    /// @notice Buyer deposits the exact deal amount into escrow.
    function deposit(uint256 dealId) external payable nonReentrant {
        Deal storage deal = _getDeal(dealId);
        if (msg.sender != deal.buyer) revert SadiqEscrow__NotBuyer();
        if (deal.state != DealState.Created) revert SadiqEscrow__WrongState(deal.state);
        if (msg.value != deal.amount) {
            revert SadiqEscrow__WrongDepositAmount(deal.amount, msg.value);
        }
        deal.state = DealState.Funded;
        emit DealFunded(dealId, msg.value);
    }

    /// @notice Seller accepts the funded deal and starts the work.
    function acceptDeal(uint256 dealId) external {
        Deal storage deal = _getDeal(dealId);
        if (msg.sender != deal.seller) revert SadiqEscrow__NotSeller();
        if (deal.state != DealState.Funded) revert SadiqEscrow__WrongState(deal.state);
        deal.state = DealState.Accepted;
        emit DealAccepted(dealId);
    }

    /// @notice Buyer releases the escrowed ETH to the seller.
    function releaseFunds(uint256 dealId) external nonReentrant {
        Deal storage deal = _getDeal(dealId);
        if (msg.sender != deal.buyer) revert SadiqEscrow__NotBuyer();
        if (deal.state != DealState.Accepted) revert SadiqEscrow__WrongState(deal.state);
        deal.state = DealState.Released;
        emit FundsReleased(dealId, deal.seller, deal.amount);
        _pay(deal.seller, deal.amount);
    }

    /// @notice Seller refunds the buyer instead of completing the deal.
    function refundBuyer(uint256 dealId) external nonReentrant {
        Deal storage deal = _getDeal(dealId);
        if (msg.sender != deal.seller) revert SadiqEscrow__NotSeller();
        if (deal.state != DealState.Funded && deal.state != DealState.Accepted) {
            revert SadiqEscrow__WrongState(deal.state);
        }
        deal.state = DealState.Refunded;
        emit BuyerRefunded(dealId, deal.buyer, deal.amount);
        _pay(deal.buyer, deal.amount);
    }

    /// @notice Buyer or seller raises a dispute; funds stay locked
    /// until the arbitrator resolves it.
    function raiseDispute(uint256 dealId) external {
        Deal storage deal = _getDeal(dealId);
        if (msg.sender != deal.buyer && msg.sender != deal.seller) {
            revert SadiqEscrow__NotParty();
        }
        if (deal.state != DealState.Funded && deal.state != DealState.Accepted) {
            revert SadiqEscrow__WrongState(deal.state);
        }
        deal.state = DealState.Disputed;
        emit DisputeRaised(dealId, msg.sender);
    }

    /// @notice Arbitrator resolves a dispute: pay the seller or refund
    /// the buyer.
    function resolveDispute(uint256 dealId, bool paySeller) external nonReentrant {
        Deal storage deal = _getDeal(dealId);
        if (msg.sender != deal.arbitrator) revert SadiqEscrow__NotArbitrator();
        if (deal.state != DealState.Disputed) revert SadiqEscrow__WrongState(deal.state);
        deal.state = DealState.Resolved;
        address paidTo = paySeller ? deal.seller : deal.buyer;
        emit DisputeResolved(dealId, paidTo, deal.amount);
        _pay(paidTo, deal.amount);
    }

    /////////////////////////
    // Views               //
    /////////////////////////

    function getDeal(uint256 dealId) external view returns (Deal memory) {
        if (dealId >= dealCount) revert SadiqEscrow__DealNotFound(dealId);
        return s_deals[dealId];
    }

    function version() public pure virtual returns (uint256) {
        return 1;
    }

    /////////////////////////
    // Internal            //
    /////////////////////////

    function _getDeal(uint256 dealId) internal view returns (Deal storage) {
        if (dealId >= dealCount) revert SadiqEscrow__DealNotFound(dealId);
        return s_deals[dealId];
    }

    function _pay(address to, uint256 amount) internal {
        // Destination is a deal party fixed at creation, the deal state
        // is set to its final value before payment, and every entry
        // point that pays is nonReentrant.
        // forge-lint: disable-next-line(reentrancy-eth, arbitrary-send-eth)
        (bool success,) = to.call{value: amount}("");
        if (!success) revert SadiqEscrow__PaymentFailed();
    }

    /// @dev Only the owner may upgrade the proxy.
    function _authorizeUpgrade(address newImplementation) internal override onlyOwner {}
}
