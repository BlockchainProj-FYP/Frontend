import { useEffect, useState } from 'react';

let currentNode = 'node1';
const listeners = new Set();

export function getSelectedNode() {
  return currentNode;
}

export function setSelectedNode(node) {
  currentNode = node;
  listeners.forEach(fn => fn());
}

export function subscribeNode(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useSelectedNode() {
  const [node, setNode] = useState(currentNode);
  useEffect(() => subscribeNode(() => setNode(currentNode)), []);
  return node;
}
