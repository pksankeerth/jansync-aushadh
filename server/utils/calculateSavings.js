function calculateSavings(brandedPrice, genericPrice) {
    const branded = Number(brandedPrice);
    const generic = Number(genericPrice);

    if (
        brandedPrice === null || brandedPrice === undefined || brandedPrice === "" ||
        genericPrice === null || genericPrice === undefined || genericPrice === "" ||
        !Number.isFinite(branded) ||
        !Number.isFinite(generic) ||
        branded < 0 ||
        generic < 0
    ) {
        throw new Error("Prices must be valid non-negative numbers.");
    }

    const difference = branded - generic;
    const savingsPercentage = branded > 0 ? (difference / branded) * 100 : null;

    return {
        brandedPrice: Number(branded.toFixed(2)),
        genericPrice: Number(generic.toFixed(2)),
        savings: Number(difference.toFixed(2)),
        savingsPercentage: savingsPercentage === null ? null : Number(savingsPercentage.toFixed(2)),
        comparisonLabel: difference > 0 ? "potential_saving" : difference < 0 ? "higher_generic_cost" : "same_price"
    };
}

module.exports = calculateSavings;
