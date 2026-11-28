'use client'

import {
  Check,
  Copy,
  Link2,
  Shield,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react'
import * as React from 'react'

import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from '@/components/ui/item'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  ConfirmDialog,
  EmptyState,
  ErrorAlert,
  LoadingState,
} from '../../_components/admin-ui'
import { AdminShell } from '../../_components/chrome'
import {
  mutate,
  useQuery,
  type InviteInfo,
  type Member,
} from '../../_lib/api'
import { useActions } from '../../_lib/use-actions'

const formatTime = (time: string) => new Date(time).toLocaleString()

export default function TeamPage() {
  const team = useQuery<{ members: Member[]; invites: InviteInfo[] }>(
    'members_list',
  )
  const { pending, error, run } = useActions<
    'invite' | 'role' | 'revoke' | 'revoke-invite'
  >()

  const [role, setRole] = React.useState<'editor' | 'admin'>('editor')
  const [label, setLabel] = React.useState('')
  const [createdLink, setCreatedLink] = React.useState<string | null>(null)
  const [copied, setCopied] = React.useState(false)
  const [removeMember, setRemoveMember] = React.useState<Member | null>(null)

  const createInvite = (event: React.FormEvent) => {
    event.preventDefault()
    void run(
      'invite',
      async () => {
        const res = await mutate<{ invite: InviteInfo; token: string }>(
          'invite_create',
          { role, label: label.trim() },
        )
        setCreatedLink(`${window.location.origin}/admin?invite=${res.token}`)
        setLabel('')
        setCopied(false)
      },
      'Could not create invite link.',
    )
  }

  const copyLink = async () => {
    if (!createdLink) return
    await navigator.clipboard.writeText(createdLink)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }

  const toggleRole = (member: Member) => {
    const nextRole = member.role === 'admin' ? 'editor' : 'admin'
    void run(
      'role',
      async () => {
        await mutate('member_role', {
          iss: member.iss,
          sub: member.sub,
          role: nextRole,
        })
      },
      'Could not change member role.',
    )
  }

  const confirmRemoveMember = () => {
    if (!removeMember) return
    void run(
      'revoke',
      async () => {
        await mutate('member_revoke', {
          iss: removeMember.iss,
          sub: removeMember.sub,
        })
        setRemoveMember(null)
      },
      'Could not remove member.',
    )
  }

  const revokeInvite = (id: string) => {
    void run(
      'revoke-invite',
      async () => {
        await mutate('invite_revoke', { id })
      },
      'Could not cancel invite.',
    )
  }

  const busy = pending.length > 0

  return (
    <AdminShell
      dialogs={
        <ConfirmDialog
          open={removeMember !== null}
          onClose={() => setRemoveMember(null)}
          pending={pending.includes('revoke')}
          title="Remove member?"
          description={`Remove ${removeMember?.label || removeMember?.sub || 'this member'}? They immediately lose draft and write access.`}
          confirmLabel="Remove"
          confirmIcon={<Trash2 />}
          confirmVariant="destructive"
          onConfirm={confirmRemoveMember}
        />
      }
    >
      <div className="flex flex-col gap-4">
        <Card>
          <CardContent className="flex flex-col gap-5">
            <div>
              <h1 className="font-heading text-2xl font-semibold tracking-tight">
                Team & Invites
              </h1>
              <p className="text-muted-foreground mt-2 text-sm">
                Zero-PII access control: Headcode stores only anonymous user IDs
                and roles. Share a one-time invite link to add a teammate.
              </p>
            </div>

            <form
              onSubmit={createInvite}
              className="flex flex-wrap items-end gap-3"
            >
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="invite-role">Role</Label>
                <Select
                  value={role}
                  disabled={busy}
                  onValueChange={(value) => {
                    if (value === 'editor' || value === 'admin') setRole(value)
                  }}
                >
                  <SelectTrigger id="invite-role" className="w-36">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="editor">Editor</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex min-w-48 flex-1 flex-col gap-1.5">
                <Label htmlFor="invite-label">Label (optional)</Label>
                <Input
                  id="invite-label"
                  value={label}
                  disabled={busy}
                  onChange={(event) => setLabel(event.target.value)}
                  placeholder="e.g. Agency editor"
                />
              </div>
              <Button type="submit" disabled={busy}>
                <UserPlus />
                Create invite link
              </Button>
            </form>

            {createdLink ? (
              <div className="bg-muted/40 flex flex-col gap-2 rounded-2xl border p-4">
                <p className="text-sm font-medium">
                  One-time invite link (shown once)
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    readOnly
                    value={createdLink}
                    aria-label="One-time invite link"
                    className="min-w-0 flex-1 font-mono text-xs"
                    onFocus={(event) => event.target.select()}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void copyLink()}
                  >
                    {copied ? <Check /> : <Copy />}
                    {copied ? 'Copied' : 'Copy'}
                  </Button>
                </div>
              </div>
            ) : null}

            <ErrorAlert error={error ?? team.error ?? null} />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex flex-col gap-5">
            <div>
              <h2 className="font-heading text-xl font-semibold tracking-tight">
                Members
              </h2>
              <p className="text-muted-foreground mt-1 text-sm">
                Active members identified by OAuth subject ID.
              </p>
            </div>

            {!team.data ? (
              team.error ? null : (
                <LoadingState>Loading team…</LoadingState>
              )
            ) : team.data.members.length === 0 ? (
              <EmptyState icon={<Users />} title="No members">
                Create an invite link to add your first teammate.
              </EmptyState>
            ) : (
              <ItemGroup>
                {team.data.members.map((member) => (
                  <Item
                    key={`${member.iss}:${member.sub}`}
                    variant="muted"
                    size="sm"
                  >
                    <ItemMedia variant="icon">
                      <Shield />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>
                        {member.label || member.sub}{' '}
                        <span className="text-muted-foreground font-mono text-xs">
                          ({member.role})
                        </span>
                      </ItemTitle>
                      <ItemDescription className="font-mono text-xs">
                        sub: {member.sub} · added {formatTime(member.created_at)}
                      </ItemDescription>
                    </ItemContent>
                    <ItemActions className="ml-auto flex items-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busy}
                        onClick={() => toggleRole(member)}
                      >
                        Make {member.role === 'admin' ? 'editor' : 'admin'}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Remove member"
                        className="text-destructive hover:text-destructive"
                        disabled={busy}
                        onClick={() => setRemoveMember(member)}
                      >
                        <Trash2 />
                      </Button>
                    </ItemActions>
                  </Item>
                ))}
              </ItemGroup>
            )}
          </CardContent>
        </Card>

        {team.data && team.data.invites.length > 0 ? (
          <Card>
            <CardContent className="flex flex-col gap-5">
              <div>
                <h2 className="font-heading text-xl font-semibold tracking-tight">
                  Open invites
                </h2>
                <p className="text-muted-foreground mt-1 text-sm">
                  Unredeemed one-time links. Cancel any invite you no longer
                  need.
                </p>
              </div>
              <ItemGroup>
                {team.data.invites.map((invite) => (
                  <Item key={invite.id} variant="muted" size="sm">
                    <ItemMedia variant="icon">
                      <Link2 />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>
                        {invite.label || 'Unnamed invite'}{' '}
                        <span className="text-muted-foreground font-mono text-xs">
                          ({invite.role})
                        </span>
                      </ItemTitle>
                      <ItemDescription>
                        Expires {formatTime(invite.expires_at)}
                      </ItemDescription>
                    </ItemContent>
                    <ItemActions className="ml-auto">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        disabled={busy}
                        onClick={() => revokeInvite(invite.id)}
                      >
                        <Trash2 />
                        Cancel
                      </Button>
                    </ItemActions>
                  </Item>
                ))}
              </ItemGroup>
            </CardContent>
          </Card>
        ) : null}
      </div>
    </AdminShell>
  )
}
