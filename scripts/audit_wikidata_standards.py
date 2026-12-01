"""Compare a CHO standards TSV with Wikidata and write an audit TSV to stdout."""

import argparse
import csv
import json
import re
import subprocess
import sys
from decimal import Decimal
from urllib.parse import urlencode

ISOTOPE_MASS = {
    "C": Decimal("12"),
    "H": Decimal("1.00782503223"),
    "O": Decimal("15.99491461957"),
}
PROTON_MASS = Decimal("1.0072764665789")
SUBSCRIPTS = str.maketrans("₀₁₂₃₄₅₆₇₈₉", "0123456789")


def wikidata_entities(identifiers):
    query = urlencode(dict(action="wbgetentities", format="json", ids="|".join(identifiers),
                           props="info|labels|claims", languages="en", redirects="no"))
    response = subprocess.check_output([
        "curl", "-fsS", "--max-time", "15", "--user-agent",
        "MAPP-Standards-Audit/1.0 (https://github.com/mapp-metabolomics-unit/gjose-stefkov-group)",
        "https://www.wikidata.org/w/api.php?" + query,
    ], timeout=20)
    entities = json.loads(response)["entities"]
    if {entity.get("id") for entity in entities.values()} != set(identifiers):
        raise ValueError("Wikidata response does not match the requested IDs")
    return entities


def claim_value(entity, property_id):
    statements = [statement for statement in entity["claims"].get(property_id, ())
                  if statement["rank"] != "deprecated"]
    best = [statement for statement in statements if statement["rank"] == "preferred"] or statements
    if len(best) != 1 or best[0]["mainsnak"]["snaktype"] != "value":
        raise ValueError(f"Expected one best value for {entity['id']} {property_id}")
    return best[0]["mainsnak"]["datavalue"]["value"]


def isotope_counts(formula):
    if not re.fullmatch(r"(?:[CHO](?:[1-9][0-9]*)?)+", formula):
        raise ValueError(f"Expected a neutral CHO formula, got {formula!r}")
    return {element: int(count or 1) for element, count in re.findall(r"([CHO])([0-9]*)", formula)}


def compare(row, entity):
    formula = claim_value(entity, "P274").translate(SUBSCRIPTS)
    mass = claim_value(entity, "P2067")
    if not mass["unit"].endswith("/Q483261"):
        raise ValueError(f"Expected {entity['id']} P2067 in daltons")
    wikidata_mass = Decimal(mass["amount"])
    reported_mz = Decimal(row["Exact mass m/z [M-H]-"])
    reported_formula = row["Molecular formula"]
    counts = isotope_counts(formula)
    calculated_mz = sum(ISOTOPE_MASS[element] * count for element, count in counts.items()) - PROTON_MASS
    delta = reported_mz - calculated_mz
    rounding_margin = (Decimal(10) ** wikidata_mass.as_tuple().exponent
                       + Decimal(10) ** reported_mz.as_tuple().exponent) / 2
    return (
        row["Std. Mix"], row["#"], row["Compound"], entity["id"], entity["labels"]["en"]["value"],
        reported_formula, formula, wikidata_mass, reported_mz, f"{calculated_mz:.8f}",
        f"{delta:.8f}", f"{delta / calculated_mz * 1_000_000:.4f}",
        isotope_counts(reported_formula) == counts, calculated_mz.quantize(reported_mz) == reported_mz,
        abs(reported_mz + PROTON_MASS - wikidata_mass) <= rounding_margin, entity["lastrevid"],
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("standards", type=argparse.FileType("r", encoding="utf-8"))
    with parser.parse_args().standards as source:
        rows = list(csv.DictReader(source, delimiter="\t"))
    identifiers = list(dict.fromkeys(row["Wikidata QID"] for row in rows))
    entities = wikidata_entities(identifiers)
    comparisons = [compare(row, entities[row["Wikidata QID"]]) for row in rows]
    writer = csv.writer(sys.stdout, delimiter="\t", lineterminator="\n")
    writer.writerow((
        "mix", "standard_index", "compound", "wikidata_qid", "wikidata_label",
        "reported_formula", "wikidata_formula", "wikidata_neutral_mass_da", "reported_m_minus_h_mz",
        "calculated_m_minus_h_mz", "reported_minus_calculated_mz", "reported_minus_calculated_ppm",
        "formula_match", "mz_matches_at_reported_precision", "mz_compatible_with_wikidata_rounding",
        "wikidata_revision",
    ))
    writer.writerows(comparisons)


if __name__ == "__main__":
    main()
