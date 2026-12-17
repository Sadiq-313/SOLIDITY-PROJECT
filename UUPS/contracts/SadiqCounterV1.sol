// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Initializable} from "@openzeppelin/contracts/proxy/utils/Initializable.sol";
import {UUPSUpgradeable} from "@openzeppelin/contracts/proxy/utils/UUPSUpgradeable.sol";

/// @title SadiqCounterV1
/// @notice A counter behind a UUPS proxy. The proxy holds the storage
/// (count, owner) and delegates calls to this implementation. Because
/// the upgrade function lives in the implementation (that is what
/// UUPS means), the owner can later point the proxy at V2 without
/// losing the stored count.
contract SadiqCounterV1 is Initializable, UUPSUpgradeable {
    uint256 public count;
    address public owner;

    event CountChanged(uint256 newCount, address caller);
    event OwnershipTransferred(address indexed oldOwner, address indexed newOwner);

    error SadiqCounter__NotOwner();
    error SadiqCounter__ZeroOwner();

    modifier onlyOwner() {
        if (msg.sender != owner) revert SadiqCounter__NotOwner();
        _;
    }

    /// @dev The implementation itself must never be initialized -
    /// only the proxy is. This locks the implementation contract.
    constructor() {
        _disableInitializers();
    }

    /// @notice Runs once, through the proxy, instead of a constructor.
    function initialize(address owner_, uint256 startCount) public initializer {
        if (owner_ == address(0)) revert SadiqCounter__ZeroOwner();
        owner = owner_;
        count = startCount;
    }

    function increment() public virtual {
        count += 1;
        emit CountChanged(count, msg.sender);
    }

    function setCount(uint256 newCount) public onlyOwner {
        count = newCount;
        emit CountChanged(newCount, msg.sender);
    }

    function transferOwnership(address newOwner) public onlyOwner {
        if (newOwner == address(0)) revert SadiqCounter__ZeroOwner();
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }

    function version() public pure virtual returns (uint256) {
        return 1;
    }

    /// @dev Only the owner may upgrade the proxy to a new implementation.
    function _authorizeUpgrade(address newImplementation) internal override onlyOwner {}
}
