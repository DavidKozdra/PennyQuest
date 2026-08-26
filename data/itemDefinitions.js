// UMD catalog shared by the browser editor and CommonJS tooling. Definitions
// remain plain data; createRegistry adapts them to the installed engine API.
(function initExcaliburItemCatalog(root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.ExcaliburItemCatalog = api;
})(
  typeof globalThis !== "undefined" ? globalThis : this,
  function createExcaliburItemCatalog() {
    const definitions = {
      item_moonflower: {
        name: "Moonflower",
        sprite: "item_moonflower",
        category: "Quest",
        baseValue: 30,
        weight: 0.1,
        rarity: 1.5,
        tradable: true,
        tags: ["flower", "quest", "river"],
      },
      item_tonic: {
        name: "Health Tonic",
        sprite: "item_tonic",
        category: "Consumable",
        baseValue: 25,
        weight: 0.5,
        rarity: 1,
        tradable: true,
        tags: ["consumable", "healing"],
      },
      item_map: {
        name: "Old Map",
        sprite: "item_map",
        category: "Quest",
        baseValue: 50,
        weight: 0.1,
        rarity: 2,
        tradable: false,
        tags: ["map", "quest", "book"],
      },
      item_gold: {
        name: "Gold",
        sprite: "item_gold",
        category: "Currency",
        baseValue: 1,
        weight: 0,
        rarity: 1,
        tradable: false,
        currency: true,
        tags: ["currency"],
      },
    };

    function createRegistry(itemFactory) {
      if (
        !itemFactory?.createLibrary ||
        !itemFactory?.createRegistryFromLibrary
      ) {
        throw new Error(
          "Koz Items.itemFactory is required to create the Excalibur item registry.",
        );
      }
      class ExcaliburItem {
        constructor(properties) {
          Object.assign(this, properties || {});
        }
        getValue(modifiers) {
          return itemFactory.calculateItemValue(this, modifiers);
        }
        toJSON() {
          const value = Object.assign({}, this);
          if (value.tags instanceof Set) value.tags = Array.from(value.tags);
          return value;
        }
      }
      const library = itemFactory.createLibrary(definitions, ExcaliburItem);
      return itemFactory.createRegistryFromLibrary(library);
    }

    return { definitions, createRegistry };
  },
);
