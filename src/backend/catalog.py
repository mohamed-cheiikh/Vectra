"""
SignCoach MR — Gestionnaire du Catalogue de Signes & Moteur RAG (Phase 5)
Charge, valide (schema.yaml) et indexe les fiches de signes validées.
Garantit une recherche exacte en O(1) pour éliminer toute hallucination du tuteur LLM.
"""

import os
import re
import glob
import json
import yaml
import jsonschema
from typing import Dict, List, Optional, Any


def normalize_gloss(gloss: str) -> str:
    """Clé canonique d'un signe : majuscules, '-' et espaces remplacés par '_' (THANK-YOU == THANK_YOU)."""
    return re.sub(r"[\s-]+", "_", gloss.strip().upper())


class SignCatalog:
    def __init__(self, catalog_dir: Optional[str] = None):
        if catalog_dir is None:
            # Chemin relatif standard depuis src/backend
            base_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
            catalog_dir = os.path.join(base_dir, "data", "signs_catalog")

        self.catalog_dir = catalog_dir
        self.schema_path = os.path.join(self.catalog_dir, "schema.yaml")
        self.cards: Dict[str, Dict[str, Any]] = {}
        self.schema: Optional[Dict[str, Any]] = None

        self.load_schema()
        self.load_and_validate_all_cards()

    def load_schema(self):
        if not os.path.exists(self.schema_path):
            raise FileNotFoundError(f"Schéma introuvable : {self.schema_path}")
        with open(self.schema_path, "r", encoding="utf-8") as f:
            self.schema = yaml.safe_load(f)

    def load_and_validate_all_cards(self):
        self.cards.clear()
        yaml_files = glob.glob(os.path.join(self.catalog_dir, "**", "*.yaml"), recursive=True)
        valid_count = 0

        for file_path in yaml_files:
            # Ne pas charger le fichier schema.yaml lui-même
            if os.path.basename(file_path) == "schema.yaml":
                continue

            with open(file_path, "r", encoding="utf-8") as f:
                card_data = yaml.safe_load(f)

            if not card_data or "gloss" not in card_data:
                continue

            # Validation formelle JSON Schema
            try:
                jsonschema.validate(instance=card_data, schema=self.schema)
            except jsonschema.ValidationError as err:
                raise ValueError(f"Fiche invalide [{file_path}] : {err.message}")

            gloss = normalize_gloss(card_data["gloss"])
            if gloss in self.cards:
                raise ValueError(f"Fiche en double pour le signe '{gloss}' : {file_path}")
            self.cards[gloss] = card_data
            valid_count += 1

        print(f"[SignCatalog] {valid_count} fiches validées avec succès depuis {self.catalog_dir}.")

    def get_card(self, gloss: str) -> Optional[Dict[str, Any]]:
        """Recherche exacte instantanée O(1) par étiquette de signe (ex: 'A', 'HELLO')."""
        if not gloss:
            return None
        return self.cards.get(normalize_gloss(gloss), None)

    def list_all_cards(self) -> List[Dict[str, Any]]:
        return list(self.cards.values())

    def list_alphabet_cards(self) -> List[Dict[str, Any]]:
        return [c for c in self.cards.values() if c.get("theme") == "alphabet"]

    def list_word_cards(self) -> List[Dict[str, Any]]:
        return [c for c in self.cards.values() if c.get("theme") != "alphabet"]

    def export_frontend_json(self, output_path: str):
        """Exporte le catalogue complet en JSON pour consultation instantanée dans le frontend."""
        os.makedirs(os.path.dirname(output_path), exist_ok=True)
        with open(output_path, "w", encoding="utf-8") as f:
            json.dump(self.cards, f, ensure_ascii=False, indent=2)
        print(f"[SignCatalog] Catalogue exporté vers {output_path}")

# Instance globale singleton
catalog = SignCatalog()

if __name__ == "__main__":
    cat = SignCatalog()
    # Export automatique pour le frontend
    base_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    frontend_out = os.path.join(base_dir, "src", "frontend", "public", "data", "signs_catalog.json")
    cat.export_frontend_json(frontend_out)

    print("Verification des fiches :")
    for sample in ["A", "B", "C", "HELLO", "THANK_YOU"]:
        card = cat.get_card(sample)
        if card:
            print(f"  [OK] Signe '{sample}' valide : {card['handshape']['description'][:50]}...")
        else:
            print(f"  [ERR] Signe '{sample}' introuvable !")
