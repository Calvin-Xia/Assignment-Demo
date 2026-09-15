import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useRegister } from '../hooks/use-auth'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '../components/ui/card'

export function RegisterPage() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [nickname, setNickname] = useState('')
  const [localError, setLocalError] = useState<string | null>(null)
  const register = useRegister()

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setLocalError(null)

    if (!username.trim()) {
      setLocalError('请输入用户名')
      return
    }
    if (username.trim().length < 3 || username.trim().length > 30) {
      setLocalError('用户名长度必须在 3-30 个字符之间')
      return
    }
    if (!/^[a-zA-Z0-9_]+$/.test(username.trim())) {
      setLocalError('用户名只能包含字母、数字和下划线')
      return
    }
    if (!password) {
      setLocalError('请输入密码')
      return
    }
    if (password.length < 8) {
      setLocalError('密码长度不能少于 8 个字符')
      return
    }
    if (password !== confirmPassword) {
      setLocalError('两次输入的密码不一致')
      return
    }
    if (!nickname.trim()) {
      setLocalError('请输入昵称')
      return
    }
    if (nickname.trim().length > 50) {
      setLocalError('昵称长度不能超过 50 个字符')
      return
    }

    register.mutate({
      username: username.trim(),
      password,
      nickname: nickname.trim(),
    })
  }

  const error = localError || (register.isError ? register.error?.message : null)

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1 text-center">
          <CardTitle className="text-2xl font-bold">注册</CardTitle>
          <CardDescription>创建一个新账号</CardDescription>
        </CardHeader>

        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            {error && (
              <div className="rounded-md bg-red-50 p-3 text-sm text-red-600">
                {error}
              </div>
            )}

            <div className="space-y-2">
              <label htmlFor="username" className="text-sm font-medium">
                用户名
              </label>
              <Input
                id="username"
                type="text"
                placeholder="3-30 个字符，字母数字下划线"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={register.isPending}
                required
                minLength={3}
                maxLength={30}
                autoComplete="username"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="password" className="text-sm font-medium">
                密码
              </label>
              <Input
                id="password"
                type="password"
                placeholder="至少 8 个字符"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={register.isPending}
                required
                minLength={8}
                autoComplete="new-password"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="confirmPassword" className="text-sm font-medium">
                确认密码
              </label>
              <Input
                id="confirmPassword"
                type="password"
                placeholder="再次输入密码"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={register.isPending}
                required
                minLength={8}
                autoComplete="new-password"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="nickname" className="text-sm font-medium">
                昵称
              </label>
              <Input
                id="nickname"
                type="text"
                placeholder="你的显示名称"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                disabled={register.isPending}
                required
                maxLength={50}
              />
            </div>
          </CardContent>

          <CardFooter className="flex flex-col space-y-4">
            <Button
              type="submit"
              className="w-full"
              disabled={register.isPending}
            >
              {register.isPending ? '注册中...' : '注册'}
            </Button>

            <div className="text-center text-sm text-muted-foreground">
              已有账号？{' '}
              <Link to="/login" className="text-primary hover:underline">
                去登录
              </Link>
            </div>
          </CardFooter>
        </form>
      </Card>
    </div>
  )
}
