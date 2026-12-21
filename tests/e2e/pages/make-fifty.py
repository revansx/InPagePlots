"""Print the wikitext of the "InPagePlots fifty charts" test page."""
import random

random.seed(1)
out = ["Fifty charts of 100 values each, for checking load and scroll speed.\n"]
for c in range(50):
    t = ["line", "bar", "area"][c % 3]
    rows = ["Point,A,B"] + [f"P{i},{random.randint(0, 100)},{random.randint(0, 100)}" for i in range(50)]
    out.append(f'<inpageplot type="{t}" title="Chart {c + 1}" height="250">\n' + "\n".join(rows) + "\n</inpageplot>\n")
print("\n".join(out))
