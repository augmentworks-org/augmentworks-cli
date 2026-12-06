import unittest

from cart import cart_total


class CartTests(unittest.TestCase):
    def test_three_units(self):
        self.assertEqual(cart_total(3, 175), 525)

    def test_empty_cart(self):
        self.assertEqual(cart_total(0, 199), 0)

    def test_free_item(self):
        self.assertEqual(cart_total(4, 0), 0)


if __name__ == "__main__":
    unittest.main()
