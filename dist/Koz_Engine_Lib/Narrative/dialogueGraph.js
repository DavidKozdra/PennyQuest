(function initDialogueGraphLib(root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function createDialogueGraphApi() {
  function clone(value) {
    return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
  }

  function cleanId(value, fallback) {
    const id = String(value || "").trim().replace(/[^a-zA-Z0-9_-]+/g, "_");
    return id || fallback;
  }

  function normalizeChoice(choice, index) {
    const source = choice && typeof choice === "object" ? choice : {};
    return {
      id: cleanId(source.id, `choice_${index + 1}`),
      label: String(source.label || `Choice ${index + 1}`),
      nextId: source.nextId ? cleanId(source.nextId, null) : null,
      conditions: Array.isArray(source.conditions) ? clone(source.conditions) : [],
      effects: Array.isArray(source.effects) ? clone(source.effects) : [],
    };
  }

  function normalizeNode(node, index) {
    const source = node && typeof node === "object" ? node : {};
    return {
      id: cleanId(source.id, `node_${index + 1}`),
      speaker: String(source.speaker || ""),
      text: String(source.text || ""),
      nextId: source.nextId ? cleanId(source.nextId, null) : null,
      choices: Array.isArray(source.choices)
        ? source.choices.map(normalizeChoice)
        : [],
      conditions: Array.isArray(source.conditions) ? clone(source.conditions) : [],
      effects: Array.isArray(source.effects) ? clone(source.effects) : [],
      meta: source.meta && typeof source.meta === "object" ? clone(source.meta) : {},
    };
  }

  function createDialogueGraph(options) {
    const source = options && typeof options === "object" ? options : {};
    const graphId = cleanId(source.id, "dialogue");
    let graphName = String(source.name || graphId);
    const nodes = new Map();
    const inputNodes = Array.isArray(source.nodes) && source.nodes.length
      ? source.nodes
      : [{ id: "start", speaker: "", text: "" }];
    inputNodes.forEach(function addInitial(node, index) {
      const normalized = normalizeNode(node, index);
      if (nodes.has(normalized.id)) normalized.id = `${normalized.id}_${index + 1}`;
      nodes.set(normalized.id, normalized);
    });
    let startNodeId = nodes.has(source.startNodeId) ? source.startNodeId : nodes.keys().next().value;

    function listNodes() {
      return Array.from(nodes.values()).map(clone);
    }

    function getNode(id) {
      const node = nodes.get(String(id));
      return node ? clone(node) : null;
    }

    function addNode(node) {
      const normalized = normalizeNode(node, nodes.size);
      let id = normalized.id;
      let suffix = 2;
      while (nodes.has(id)) id = `${normalized.id}_${suffix++}`;
      normalized.id = id;
      nodes.set(id, normalized);
      if (!startNodeId) startNodeId = id;
      return clone(normalized);
    }

    function updateNode(id, patch) {
      const current = nodes.get(String(id));
      if (!current) return null;
      const merged = normalizeNode(Object.assign({}, current, clone(patch || {})), 0);
      merged.id = current.id;
      nodes.set(current.id, merged);
      return clone(merged);
    }

    function removeNode(id) {
      const targetId = String(id);
      if (!nodes.has(targetId)) return null;
      const removed = nodes.get(targetId);
      nodes.delete(targetId);
      for (const node of nodes.values()) {
        if (node.nextId === targetId) node.nextId = null;
        node.choices.forEach(function unlink(choice) {
          if (choice.nextId === targetId) choice.nextId = null;
        });
      }
      if (startNodeId === targetId) startNodeId = nodes.keys().next().value || null;
      return clone(removed);
    }

    function setStartNode(id) {
      const targetId = String(id);
      if (!nodes.has(targetId)) return false;
      startNodeId = targetId;
      return true;
    }

    function setName(name) {
      graphName = String(name || graphId);
      return graphName;
    }

    function validate() {
      const errors = [];
      if (!nodes.size) errors.push("Dialogue must contain at least one node.");
      if (startNodeId && !nodes.has(startNodeId)) errors.push("Start node does not exist.");
      for (const node of nodes.values()) {
        if (!node.text.trim()) errors.push(`Node "${node.id}" has no dialogue text.`);
        if (node.nextId && !nodes.has(node.nextId)) errors.push(`Node "${node.id}" links to missing node "${node.nextId}".`);
        node.choices.forEach(function validateChoice(choice) {
          if (!choice.label.trim()) errors.push(`Node "${node.id}" contains an empty choice label.`);
          if (choice.nextId && !nodes.has(choice.nextId)) errors.push(`Choice "${choice.id}" links to missing node "${choice.nextId}".`);
        });
      }
      return { valid: errors.length === 0, errors: errors };
    }

    function serialize() {
      return {
        schemaVersion: 1,
        id: graphId,
        name: graphName,
        startNodeId: startNodeId,
        nodes: listNodes(),
        meta: source.meta && typeof source.meta === "object" ? clone(source.meta) : {},
      };
    }

    return {
      id: graphId,
      listNodes: listNodes,
      getNode: getNode,
      addNode: addNode,
      updateNode: updateNode,
      removeNode: removeNode,
      setStartNode: setStartNode,
      setName: setName,
      getStartNodeId: function getStartNodeId() { return startNodeId; },
      validate: validate,
      serialize: serialize,
    };
  }

  return {
    normalizeNode: normalizeNode,
    createDialogueGraph: createDialogueGraph,
  };
});
