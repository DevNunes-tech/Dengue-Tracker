export type RiskLevel = "alto_risco" | "medio_risco" | "baixo_risco"

export interface LoginResponse {
  status: string
  message?: string
  token: string
  data: {
    user: {
      id: number
      name: string
      email: string
      verified: boolean
      createdAt: string
      updatedAt: string
    }
  }
}

export interface FocusSubmission {
  id?: number
  address: string
  description: string
  riskLevel: RiskLevel
  location: { lat: number; lng: number }
  photo: File | null
  timestamp: string
  photoUrl?: string
  reportadoPor?: string
  apiResponse?: {
    data?: {
      id?: number
      photoUrl?: string
      user?: { id: number; name: string }
    }
  }
}

export interface User {
  id: number
  name: string
  email: string
}

export interface AuthContextType {
  user: User | null
  token: string | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (token: string, userData: User) => void
  logout: () => void
  checkAuth: () => boolean
}

export interface ProtectedRouteProps {
  children: React.ReactNode
}