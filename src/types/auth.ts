export interface User {
  id: string
  username: string
  nickname: string
}

export interface AuthResponse {
  user: User
  token: string
}

export interface LoginInput {
  username: string
  password: string
}

export interface RegisterInput {
  username: string
  password: string
  nickname: string
}
