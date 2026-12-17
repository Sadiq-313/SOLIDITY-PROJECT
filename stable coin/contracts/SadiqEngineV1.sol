// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Initializable} from "@openzeppelin/contracts/proxy/utils/Initializable.sol";
import {ERC1967Utils} from "@openzeppelin/contracts/proxy/ERC1967/ERC1967Utils.sol";
import {IERC1822Proxiable} from "@openzeppelin/contracts/interfaces/draft-IERC1822.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {SadiqStableCoin} from "./SadiqStableCoin.sol";

interface IPriceFeed {
    function decimals() external view returns (uint8);
    function latestRoundData()
        external
        view
        returns (uint80, int256, uint256, uint256, uint80);
}

/// @notice Minimal UUPS base written for this project, using only the
/// OpenZeppelin contracts package (no contracts-upgradeable package).
/// The upgrade function lives in the implementation itself; the proxy
/// only delegatecalls. Upgrades must be authorized by the child
/// contract through _authorizeUpgrade.
abstract contract SadiqUUPS is IERC1822Proxiable {
    address private immutable _self = address(this);

    error SadiqUUPS__UnauthorizedCallContext();
    error SadiqUUPS__UnsupportedProxiableUUID(bytes32 slot);

    modifier onlyProxy() {
        if (address(this) == _self || ERC1967Utils.getImplementation() != _self) {
            revert SadiqUUPS__UnauthorizedCallContext();
        }
        _;
    }

    /// @notice ERC-1822: must revert when called through a proxy.
    function proxiableUUID() external view virtual returns (bytes32) {
        if (address(this) != _self) revert SadiqUUPS__UnauthorizedCallContext();
        return ERC1967Utils.IMPLEMENTATION_SLOT;
    }

    function upgradeToAndCall(address newImplementation, bytes calldata data)
        external
        payable
        onlyProxy
    {
        _authorizeUpgrade(newImplementation);
        // Refuse to upgrade to something that is not UUPS-compatible,
        // otherwise upgradeability would be lost forever.
        try IERC1822Proxiable(newImplementation).proxiableUUID() returns (bytes32 slot) {
            if (slot != ERC1967Utils.IMPLEMENTATION_SLOT) {
                revert SadiqUUPS__UnsupportedProxiableUUID(slot);
            }
        } catch {
            revert SadiqUUPS__UnsupportedProxiableUUID(bytes32(0));
        }
        ERC1967Utils.upgradeToAndCall(newImplementation, data);
    }

    function _authorizeUpgrade(address newImplementation) internal virtual;
}

/// @title SadiqEngineV1
/// @notice Collateral-backed stablecoin engine (single collateral type).
/// Deposit collateral, mint SSUSD against it at 200% collateralization
/// (50% liquidation threshold). No minting fee in V1.
/// Runs behind an ERC1967 UUPS proxy; all state lives in the proxy.
contract SadiqEngineV1 is Initializable, SadiqUUPS, ReentrancyGuard {
    uint256 public constant LIQUIDATION_THRESHOLD = 50; // percent
    uint256 public constant LIQUIDATION_BONUS = 10; // percent
    uint256 public constant MIN_HEALTH_FACTOR = 1e18;
    uint256 internal constant PRECISION = 1e18;

    // --- Storage layout: V2 must keep this order and only append. ---
    address public owner;
    IERC20 public collateralToken;
    IPriceFeed public priceFeed;
    SadiqStableCoin public stableCoin;
    mapping(address => uint256) public collateralDeposited;
    mapping(address => uint256) public debtMinted;

    event CollateralDeposited(address indexed user, uint256 amount);
    event CollateralRedeemed(address indexed user, uint256 amount);
    event StableMinted(address indexed user, uint256 amount);
    event StableBurned(address indexed user, uint256 amount);
    event Liquidated(
        address indexed user, address indexed liquidator, uint256 debtCovered, uint256 collateralSeized
    );
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    error SadiqEngine__ZeroAmount();
    error SadiqEngine__ZeroAddress();
    error SadiqEngine__NotOwner();
    error SadiqEngine__HealthFactorTooLow(uint256 healthFactor);
    error SadiqEngine__HealthFactorOk();
    error SadiqEngine__InsufficientCollateral();
    error SadiqEngine__InsufficientDebt();
    error SadiqEngine__TransferFailed();
    error SadiqEngine__InvalidPrice();

    modifier onlyOwner() {
        if (msg.sender != owner) revert SadiqEngine__NotOwner();
        _;
    }

    /// @dev Lock the implementation itself so nobody can initialize it
    /// directly; only the proxy's storage gets initialized.
    constructor() {
        _disableInitializers();
    }

    function initialize(address collateral, address feed, address stable, address initialOwner)
        external
        initializer
    {
        if (
            collateral == address(0) || feed == address(0) || stable == address(0)
                || initialOwner == address(0)
        ) {
            revert SadiqEngine__ZeroAddress();
        }
        collateralToken = IERC20(collateral);
        priceFeed = IPriceFeed(feed);
        stableCoin = SadiqStableCoin(stable);
        owner = initialOwner;
    }

    function transferOwnership(address newOwner) external onlyOwner {
        if (newOwner == address(0)) revert SadiqEngine__ZeroAddress();
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }

    function _authorizeUpgrade(address) internal override onlyOwner {}

    // ---------------- Core actions ----------------

    function depositCollateral(uint256 amount) external nonReentrant {
        if (amount == 0) revert SadiqEngine__ZeroAmount();
        collateralDeposited[msg.sender] += amount;
        emit CollateralDeposited(msg.sender, amount);
        // nonReentrant guard is active and state is updated first (CEI).
        // forge-lint: disable-next-line(reentrancy-no-eth)
        if (!collateralToken.transferFrom(msg.sender, address(this), amount)) {
            revert SadiqEngine__TransferFailed();
        }
    }

    /// @notice V1 minting: no fee. V2 overrides this to charge a fee.
    function mintStable(uint256 amount) external virtual nonReentrant {
        _mintStable(msg.sender, amount);
    }

    function _mintStable(address user, uint256 amount) internal {
        if (amount == 0) revert SadiqEngine__ZeroAmount();
        debtMinted[user] += amount;
        _revertIfHealthFactorTooLow(user);
        emit StableMinted(user, amount);
        // nonReentrant guard is active and state is updated first (CEI).
        // forge-lint: disable-next-line(reentrancy-no-eth)
        stableCoin.mint(user, amount);
    }

    function burnStable(uint256 amount) external nonReentrant {
        if (amount == 0) revert SadiqEngine__ZeroAmount();
        if (amount > debtMinted[msg.sender]) revert SadiqEngine__InsufficientDebt();
        debtMinted[msg.sender] -= amount;
        emit StableBurned(msg.sender, amount);
        // nonReentrant guard is active and state is updated first (CEI).
        // forge-lint: disable-next-line(reentrancy-no-eth)
        if (!stableCoin.transferFrom(msg.sender, address(this), amount)) {
            revert SadiqEngine__TransferFailed();
        }
        // nonReentrant guard is active and state is updated first (CEI).
        // forge-lint: disable-next-line(reentrancy-no-eth)
        stableCoin.burn(amount);
    }

    function redeemCollateral(uint256 amount) external nonReentrant {
        if (amount == 0) revert SadiqEngine__ZeroAmount();
        if (amount > collateralDeposited[msg.sender]) {
            revert SadiqEngine__InsufficientCollateral();
        }
        collateralDeposited[msg.sender] -= amount;
        _revertIfHealthFactorTooLow(msg.sender);
        emit CollateralRedeemed(msg.sender, amount);
        // nonReentrant guard is active and state is updated first (CEI).
        // forge-lint: disable-next-line(reentrancy-no-eth)
        if (!collateralToken.transfer(msg.sender, amount)) {
            revert SadiqEngine__TransferFailed();
        }
    }

    /// @notice Liquidate an unhealthy position: the liquidator repays
    /// part of the debt and receives collateral worth that much plus a
    /// 10% bonus.
    function liquidate(address user, uint256 debtToCover) external nonReentrant {
        if (debtToCover == 0) revert SadiqEngine__ZeroAmount();
        if (getHealthFactor(user) >= MIN_HEALTH_FACTOR) revert SadiqEngine__HealthFactorOk();
        if (debtToCover > debtMinted[user]) revert SadiqEngine__InsufficientDebt();

        uint256 collateralForDebt = getCollateralAmountFromUsd(debtToCover);
        uint256 bonus = (collateralForDebt * LIQUIDATION_BONUS) / 100;
        uint256 seized = collateralForDebt + bonus;
        if (seized > collateralDeposited[user]) revert SadiqEngine__InsufficientCollateral();

        debtMinted[user] -= debtToCover;
        collateralDeposited[user] -= seized;
        emit Liquidated(user, msg.sender, debtToCover, seized);

        // nonReentrant guard is active and state is updated first (CEI).
        // forge-lint: disable-next-line(reentrancy-no-eth)
        if (!stableCoin.transferFrom(msg.sender, address(this), debtToCover)) {
            revert SadiqEngine__TransferFailed();
        }
        // nonReentrant guard is active and state is updated first (CEI).
        // forge-lint: disable-next-line(reentrancy-no-eth)
        stableCoin.burn(debtToCover);
        // nonReentrant guard is active and state is updated first (CEI).
        // forge-lint: disable-next-line(reentrancy-no-eth)
        if (!collateralToken.transfer(msg.sender, seized)) {
            revert SadiqEngine__TransferFailed();
        }
    }

    // ---------------- Views / math ----------------

    /// @notice Collateral price in USD, scaled to 18 decimals.
    function getPrice() public view returns (uint256) {
        // Only the answer is needed; round/timestamp fields are ignored
        // in this simplified engine (a production version would check
        // staleness).
        // forge-lint: disable-next-line(unused-return)
        (, int256 answer,,,) = priceFeed.latestRoundData();
        if (answer <= 0) revert SadiqEngine__InvalidPrice();
        // forge-lint: disable-next-line(unsafe-typecast)
        return uint256(answer) * 1e10; // feed has 8 decimals -> 18
    }

    /// @notice USD value (18 decimals) of a collateral amount.
    function getUsdValue(uint256 collateralAmount) public view returns (uint256) {
        return (collateralAmount * getPrice()) / PRECISION;
    }

    /// @notice Collateral amount worth the given USD value (18 decimals).
    function getCollateralAmountFromUsd(uint256 usdAmount) public view returns (uint256) {
        return (usdAmount * PRECISION) / getPrice();
    }

    function getCollateralValue(address user) public view returns (uint256) {
        return getUsdValue(collateralDeposited[user]);
    }

    function getAccountInfo(address user)
        external
        view
        returns (uint256 debt, uint256 collateralValueUsd)
    {
        return (debtMinted[user], getCollateralValue(user));
    }

    /// @notice Health factor scaled by 1e18. Below 1e18 = liquidatable.
    /// With a 50% threshold, $2000 of collateral can back at most
    /// $1000 of debt at a health factor of exactly 1.
    function getHealthFactor(address user) public view returns (uint256) {
        uint256 debt = debtMinted[user];
        if (debt == 0) return type(uint256).max;
        return (getCollateralValue(user) * LIQUIDATION_THRESHOLD * PRECISION) / (100 * debt);
    }

    function _revertIfHealthFactorTooLow(address user) internal view {
        uint256 hf = getHealthFactor(user);
        if (hf < MIN_HEALTH_FACTOR) revert SadiqEngine__HealthFactorTooLow(hf);
    }
}
