import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiClient, User } from '@/lib/api';
import { useToast } from '@/hooks/use-toast';

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  needsLocationSetup: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  register: (email: string, password: string, name: string) => Promise<boolean>;
  googleAuth: (token: string) => Promise<boolean>;
  logout: () => void;
  updateUser: (user: User) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: React.ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();

  const isAuthenticated = !!user;
  const needsLocationSetup = isAuthenticated && !user?.favorite_city_id;

  // Check if user is already logged in on app start
  useEffect(() => {
    const checkAuthStatus = async () => {
      try {
        const token = localStorage.getItem('auth_token');
        if (token) {
          apiClient.setToken(token);
          const userProfile = await apiClient.getProfile();
          setUser(userProfile);
        }
      } catch (error) {
        console.error('Auth check failed:', error);
        // Clear invalid token
        localStorage.removeItem('auth_token');
        apiClient.clearToken();
      } finally {
        setIsLoading(false);
      }
    };

    checkAuthStatus();
  }, []);

  const login = async (email: string, password: string): Promise<boolean> => {
    try {
      setIsLoading(true);
      const response = await apiClient.login(email, password);
      
      // Set token and user data
      apiClient.setToken(response.access_token);
      setUser(response.user);
      
      toast({
        title: "Welcome back!",
        description: `Logged in as ${response.user.name}`,
      });
      
      return true;
    } catch (error) {
      console.error('Login failed:', error);
      toast({
        title: "Login failed",
        description: error instanceof Error ? error.message : "Invalid credentials",
        variant: "destructive",
      });
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (email: string, password: string, name: string): Promise<boolean> => {
    try {
      setIsLoading(true);
      const response = await apiClient.register(email, password, name);

      // Set token and user data
      apiClient.setToken(response.access_token);
      setUser(response.user);

      toast({
        title: "Welcome to Weather Watch!",
        description: `Account created for ${response.user.name}`,
      });

      return true;
    } catch (error) {
      console.error('Registration failed:', error);
      toast({
        title: "Registration failed",
        description: error instanceof Error ? error.message : "Could not create account",
        variant: "destructive",
      });
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const googleAuth = async (token: string): Promise<boolean> => {
    try {
      setIsLoading(true);
      const response = await apiClient.googleAuth(token);

      // Set token and user data
      apiClient.setToken(response.access_token);
      setUser(response.user);

      toast({
        title: "Welcome!",
        description: `Signed in with Google as ${response.user.name}`,
      });

      return true;
    } catch (error) {
      console.error('Google authentication failed:', error);
      toast({
        title: "Google sign-in failed",
        description: error instanceof Error ? error.message : "Could not sign in with Google",
        variant: "destructive",
      });
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    setUser(null);
    apiClient.clearToken();
    toast({
      title: "Logged out",
      description: "You have been logged out successfully",
    });
  };

  const updateUser = (updatedUser: User) => {
    setUser(updatedUser);
  };

  const value: AuthContextType = {
    user,
    isLoading,
    isAuthenticated,
    needsLocationSetup,
    login,
    register,
    googleAuth,
    logout,
    updateUser,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};
