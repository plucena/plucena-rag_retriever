import { useQuery } from "@tanstack/react-query";

interface AuthResponse {
  authenticated: boolean;
}

export function useAuth() {
  const { data, isLoading } = useQuery<AuthResponse>({
    queryKey: ['/api/auth/check'],
    queryFn: async () => {
      const response = await fetch('/api/auth/check', {
        credentials: 'include'
      });
      return response.json();
    },
    retry: false,
  });

  return {
    isAuthenticated: data?.authenticated || false,
    isLoading,
  };
}