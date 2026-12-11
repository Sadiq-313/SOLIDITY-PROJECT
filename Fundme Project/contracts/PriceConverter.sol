// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {AggregatorV3Interface} from "./AggregatorV3Interface.sol";

// PriceConverter — ETH ki qeemat Chainlink feed se parh kar
// kisi bhi ETH amount ko USD mein badalta hai.
library PriceConverter {
    // ETH ki qeemat USD mein (18 decimals ke saath).
    // Chainlink ETH/USD feed 8 decimals mein jawab deta hai
    // (maslan $2000 = 200000000000), is liye 10^10 se multiply
    // karke 18 decimals bana lete hain.
    function getPrice(AggregatorV3Interface priceFeed)
        internal
        view
        returns (uint256)
    {
        // Baaki values (roundId, timestamps) humein nahi chahiyein,
        // sirf answer (qeemat) chahiye.
        // forge-lint: disable-next-line(unused-return)
        (, int256 answer, , , ) = priceFeed.latestRoundData();
        // casting to 'uint256' is safe because ETH/USD ki qeemat
        // hamesha positive hoti hai
        // forge-lint: disable-next-line(unsafe-typecast)
        return uint256(answer * 10000000000);
    }

    // ethAmount (wei mein) ki USD value (18 decimals).
    // Maslan ETH $2000 ho aur amount 0.01 ETH ho:
    // (2000e18 * 0.01e18) / 1e18 = 20e18 = $20.
    function getConversionRate(
        uint256 ethAmount,
        AggregatorV3Interface priceFeed
    ) internal view returns (uint256) {
        uint256 ethPrice = getPrice(priceFeed);
        uint256 ethAmountInUsd = (ethPrice * ethAmount) / 1000000000000000000;
        return ethAmountInUsd;
    }
}