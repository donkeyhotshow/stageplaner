import React from 'react';
import { LayerManagementPanel, LayerManagementPanelProps } from '../LayerManagementPanel';

export type LayersInspectorPanelProps = LayerManagementPanelProps;

export function LayersInspectorPanel(props: LayersInspectorPanelProps) {
  return <LayerManagementPanel {...props} />;
}
