import React, { useCallback, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  APILoadingStatus,
} from '@vis.gl/react-google-maps';
import { MapPin } from 'lucide-react';

interface RestaurantMapProps {
  restaurantName: string;
  address: string;
  latitude: number;
  longitude: number;
}

const InnerMap: React.FC<RestaurantMapProps> = ({
  restaurantName,
  address,
  latitude,
  longitude,
}) => {
  const status = useApiLoadingStatus();
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [infoOpen, setInfoOpen] = useState(true);
  const handleClose = useCallback(() => setInfoOpen(false), []);

  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="w-full h-full bg-[#F6EEDC] flex flex-col items-center justify-center p-6 text-center">
        <MapPin className="w-7 h-7 text-[#641D26] mb-2" />
        <p className="font-serif text-xl font-semibold text-[#291B17]">{restaurantName}</p>
        <p className="text-sm text-[#291B17]/75 max-w-sm mt-1">{address}</p>
      </div>
    );
  }

  return (
    <GoogleMap
      defaultCenter={{ lat: latitude, lng: longitude }}
      defaultZoom={15}
      mapId="DEMO_MAP_ID"
      gestureHandling="cooperative"
      internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
      style={{ width: '100%', height: '100%' }}
    >
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: latitude, lng: longitude }}
        title={restaurantName}
        onClick={() => setInfoOpen(true)}
      >
        <Pin background="#641D26" borderColor="#291B17" glyphColor="#FFF8E9" />
      </AdvancedMarker>
      {infoOpen && marker && (
        <InfoWindow anchor={marker} onCloseClick={handleClose} maxWidth={240}>
          <div className="text-[#291B17] p-1">
            <p className="font-semibold text-sm">{restaurantName}</p>
            <p className="text-xs text-[#291B17]/75 mt-1">{address}</p>
          </div>
        </InfoWindow>
      )}
    </GoogleMap>
  );
};

export const RestaurantMap: React.FC<RestaurantMapProps> = (props) => {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  if (!apiKey || apiKey === 'MY_GOOGLE_MAPS_API_KEY') {
    return (
      <div className="w-full h-[360px] md:h-[420px] border border-[#291B17]/15 bg-[#F6EEDC] flex flex-col items-center justify-center p-6 text-center">
        <MapPin className="w-7 h-7 text-[#641D26] mb-2" />
        <p className="font-serif text-2xl font-semibold text-[#291B17]">
          {props.restaurantName}
        </p>
        <p className="text-sm text-[#291B17]/75 max-w-md mt-1">{props.address}</p>
      </div>
    );
  }

  return (
    <div className="w-full h-[360px] md:h-[420px] border border-[#291B17]/15 overflow-hidden bg-[#F6EEDC]">
      <APIProvider apiKey={apiKey} libraries={['marker']} language="en">
        <InnerMap {...props} />
      </APIProvider>
    </div>
  );
};
