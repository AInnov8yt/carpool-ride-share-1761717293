import React, { useEffect, useReducer, createContext, useContext, useCallback } from 'react';
import { Platform, Alert, ActivityIndicator, View, StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import messaging from '@react-native-firebase/messaging';
import auth from '@react-native-firebase/auth';
import Geolocation from '@react-native-community/geolocation';

import AuthScreen from './screens/AuthScreen';
import HomeScreen from './screens/HomeScreen';
import RideCreationScreen from './screens/RideCreationScreen';
import RideSearchScreen from './screens/RideSearchScreen';
import MessagingScreen from './screens/MessagingScreen';
import ProfileScreen from './screens/ProfileScreen';
import RideDetailScreen from './screens/RideDetailScreen';
import SOSAlertScreen from './screens/SOSAlertScreen';

import { requestUserPermission, onMessageListener } from './services/PushNotificationService';
import { startGPSTracking, stopGPSTracking } from './services/GPSService';
import { fetchUserProfile, fetchRides, subscribeToRideUpdates } from './services/ApiService';

// Types
type User = {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
};

type Ride = {
  id: string;
  driverId: string;
  origin: string;
  destination: string;
  departureTime: string;
  seatsAvailable: number;
  passengers: string[];
  route: any; // Simplified for brevity
};

type State = {
  user: User | null;
  loading: boolean;
  rides: Ride[];
  error: string | null;
};

type Action =
  | { type: 'RESTORE_USER'; user: User | null }
  | { type: 'SIGN_IN'; user: User }
  | { type: 'SIGN_OUT' }
  | { type: 'SET_LOADING'; loading: boolean }
  | { type: 'SET_RIDES'; rides: Ride[] }
  | { type: 'SET_ERROR'; error: string | null };

// Initial state
const initialState: State = {
  user: null,
  loading: true,
  rides: [],
  error: null,
};

// Reducer
function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'RESTORE_USER':
      return { ...state, user: action.user, loading: false };
    case 'SIGN_IN':
      return { ...state, user: action.user, loading: false, error: null };
    case 'SIGN_OUT':
      return { ...state, user: null, loading: false, rides: [], error: null };
    case 'SET_LOADING':
      return { ...state, loading: action.loading };
    case 'SET_RIDES':
      return { ...state, rides: action.rides };
    case 'SET_ERROR':
      return { ...state, error: action.error, loading: false };
    default:
      return state;
  }
}

// Contexts
const AppStateContext = createContext<State | undefined>(undefined);
const AppDispatchContext = createContext<React.Dispatch<Action> | undefined>(undefined);

// Custom hooks for context
function useAppState() {
  const context = useContext(AppStateContext);
  if (context === undefined) {
    throw new Error('useAppState must be used within an AppProvider');
  }
  return context;
}

function useAppDispatch() {
  const context = useContext(AppDispatchContext);
  if (context === undefined) {
    throw new Error('useAppDispatch must be used within an AppProvider');
  }
  return context;
}

// Navigation stacks
const Stack = createStackNavigator();

function AuthStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Auth" component={AuthScreen} />
    </Stack.Navigator>
  );
}

function AppStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="Home" component={HomeScreen} options={{ title: 'Carpool Home' }} />
      <Stack.Screen name="RideCreation" component={RideCreationScreen} options={{ title: 'Create Ride' }} />
      <Stack.Screen name="RideSearch" component={RideSearchScreen} options={{ title: 'Search Rides' }} />
      <Stack.Screen name="RideDetail" component={RideDetailScreen} options={{ title: 'Ride Details' }} />
      <Stack.Screen name="Messaging" component={MessagingScreen} options={{ title: 'Messages' }} />
      <Stack.Screen name="Profile" component={ProfileScreen} options={{ title: 'Profile' }} />
      <Stack.Screen name="SOSAlert" component={SOSAlertScreen} options={{ title: 'SOS Alert' }} />
    </Stack.Navigator>
  );
}

// App Provider component
const AppProvider: React.FC = ({ children }) => {
  const [state, dispatch] = useReducer(reducer, initialState);

  // Restore user on app start
  useEffect(() => {
    const unsubscribe = auth().onAuthStateChanged(async (firebaseUser) => {
      if (firebaseUser) {
        const user: User = {
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          displayName: firebaseUser.displayName,
          photoURL: firebaseUser.photoURL,
        };
        dispatch({ type: 'RESTORE_USER', user });
      } else {
        dispatch({ type: 'RESTORE_USER', user: null });
      }
    });
    return unsubscribe;
  }, []);

  // Fetch rides when user is signed in
  useEffect(() => {
    let unsubscribeRides: (() => void) | undefined;
    if (state.user) {
      dispatch({ type: 'SET_LOADING', loading: true });
      fetchRides()
        .then((rides) => {
          dispatch({ type: 'SET_RIDES', rides });
          dispatch({ type: 'SET_LOADING', loading: false });
        })
        .catch((error) => {
          dispatch({ type: 'SET_ERROR', error: error.message });
        });

      unsubscribeRides = subscribeToRideUpdates((updatedRides) => {
        dispatch({ type: 'SET_RIDES', rides: updatedRides });
      });
    }
    return () => {
      if (unsubscribeRides) unsubscribeRides();
    };
  }, [state.user]);

  // Request push notification permission and listen for messages
  useEffect(() => {
    if (state.user) {
      requestUserPermission()
        .then((granted) => {
          if (!granted) {
            Alert.alert('Push Notifications Disabled', 'Enable notifications to receive ride updates and alerts.');
          }
        })
        .catch(() => {
          // silently fail
        });

      const unsubscribeMessage = onMessageListener((remoteMessage) => {
        Alert.alert('New Notification', remoteMessage.notification?.title ?? 'You have a new message');
      });

      return () => {
        unsubscribeMessage();
      };
    }
  }, [state.user]);

  // Start GPS tracking when user is signed in
  useEffect(() => {
    if (state.user) {
      startGPSTracking(state.user.uid);
      return () => {
        stopGPSTracking();
      };
    }
  }, [state.user]);

  return (
    <AppStateContext.Provider value={state}>
      <AppDispatchContext.Provider value={dispatch}>{children}</AppDispatchContext.Provider>
    </AppStateContext.Provider>
  );
};

// Main App component
const App: React.FC = () => {
  const state = useAppState();

  if (state.loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      {state.user ? <AppStack /> : <AuthStack />}
    </NavigationContainer>
  );
};

// Root component wrapping App with provider
const Root: React.FC = () => (
  <AppProvider>
    <App />
  </AppProvider>
);

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default Root;