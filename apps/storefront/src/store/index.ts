import { configureStore, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { AuthUser } from '@elite/types';

export interface HydratedCartState {
  items: Array<{
    productId: string;
    variantSku: string;
    productName: string;
    slug: string;
    imageUrl: string;
    weightGrams: number;
    weightLabel: string;
    cuttingStyleId?: string;
    cuttingStyleName?: string;
    cuttingChargePaise: number;
    unitPricePaise: number;
    mrpPaise: number;
    quantity: number;
    lineTotalPaise: number;
  }>;
  couponCode?: string;
  pincode?: string;
  zoneName?: string;
  subtotalPaise: number;
  cuttingTotalPaise: number;
  deliveryFeePaise: number;
  taxPaise: number;
  discountPaise: number;
  totalPaise: number;
  itemCount: number;
}

const initialCart: HydratedCartState = {
  items: [],
  subtotalPaise: 0,
  cuttingTotalPaise: 0,
  deliveryFeePaise: 0,
  taxPaise: 0,
  discountPaise: 0,
  totalPaise: 0,
  itemCount: 0,
};

const appSlice = createSlice({
  name: 'app',
  initialState: {
    user: null as (AuthUser & { walletBalancePaise?: number; loyaltyPoints?: number; referralCode?: string }) | null,
    cart: initialCart,
    pincode: '500081',
    zoneLabel: 'Madhapur & Hitech City (500081)',
    cms: null as Record<string, unknown> | null,
    toast: null as string | null,
  },
  reducers: {
    setUser(state, action: PayloadAction<typeof state.user>) {
      state.user = action.payload;
    },
    setCart(state, action: PayloadAction<HydratedCartState>) {
      state.cart = action.payload;
    },
    setDeliveryZone(state, action: PayloadAction<{ pincode: string; zoneLabel: string }>) {
      state.pincode = action.payload.pincode;
      state.zoneLabel = action.payload.zoneLabel;
    },
    setCms(state, action: PayloadAction<Record<string, unknown>>) {
      state.cms = action.payload;
    },
    showToast(state, action: PayloadAction<string | null>) {
      state.toast = action.payload;
    },
  },
});

export const { setUser, setCart, setDeliveryZone, setCms, showToast } = appSlice.actions;

export const store = configureStore({
  reducer: { app: appSlice.reducer },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
