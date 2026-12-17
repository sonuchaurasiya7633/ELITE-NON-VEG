/** The small part of the Google Maps JavaScript API that LiveMap uses. */
export interface LatLng {
  lat: number;
  lng: number;
}
export interface GListener {
  remove(): void;
}
export interface GMap {
  fitBounds(bounds: GBounds, padding?: number): void;
  setCenter(position: LatLng): void;
  setZoom(zoom: number): void;
  getZoom(): number | undefined;
  addListener(event: string, handler: () => void): GListener;
}
export interface GBounds {
  extend(position: LatLng): void;
}
export interface GMarker {
  setMap(map: GMap | null): void;
  setPosition(position: LatLng): void;
  setIcon(icon: object): void;
  setTitle(title: string): void;
  addListener(event: string, handler: () => void): GListener;
}
export interface GPolyline {
  setMap(map: GMap | null): void;
  setPath(path: LatLng[]): void;
}
export interface GInfoWindow {
  setContent(content: Node): void;
  open(options: { map: GMap; anchor: GMarker }): void;
}
export interface GoogleMaps {
  Map: new (element: HTMLElement, options: object) => GMap;
  Marker: new (options: object) => GMarker;
  Polyline: new (options: object) => GPolyline;
  LatLngBounds: new () => GBounds;
  InfoWindow: new () => GInfoWindow;
  SymbolPath: { CIRCLE: number; FORWARD_CLOSED_ARROW: number };
}
