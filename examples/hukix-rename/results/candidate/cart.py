from pricing import item_total


def cart_total(quantity, unit_price):
    """Return the total for a single-item cart in whole cents."""
    return item_total(quantity, unit_price)
