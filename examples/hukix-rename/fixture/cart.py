from pricing import line_total


def cart_total(quantity, unit_price):
    """Return the total for a single-item cart in whole cents."""
    return line_total(quantity, unit_price)
