import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  UserPlus,
  MoreHorizontal,
  Mail,
  Trash2,
  Crown,
  Users,
  Search,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { useSendInviteMutation } from "../../state/api/userApi";
import {
  useGetAllTeamUsersQuery,
  useGetTeamInvitesQuery,
  useCancelTeamInviteMutation,
  useRemoveTeamUserMutation,
  useChangeTeamMemberRoleMutation,
  type TeamUser,
  type TeamInvite,
} from "../../state/api/teamApi";
import { useAppSelector } from "../../state/hook";
import Loading from "@/components/custom/Loading";
import { getImageUrl } from "@/lib/utils";

export default function TeamPage() {
  const { data: usersData, isLoading: isLoadingUsers } =
    useGetAllTeamUsersQuery();
  const { data: invitesData } = useGetTeamInvitesQuery();
  const [cancelTeamInvite] = useCancelTeamInviteMutation();
  const [removeTeamUser] = useRemoveTeamUserMutation();
  const [changeTeamMemberRole] = useChangeTeamMemberRoleMutation();
  const currentUser = useAppSelector((state) => state.auth.user);

  const teamMembers = usersData?.users || [];
  const invitations = invitesData?.invites || [];

  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [isInviteDialogOpen, setIsInviteDialogOpen] = useState(false);
  const [sendInvite, { isLoading: isSending }] = useSendInviteMutation();
  const emailsRef = useRef<HTMLInputElement>(null);
  const roleRef = useRef<string>("MEMBER");
  const messageRef = useRef<HTMLTextAreaElement>(null);

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const formatTimeAgo = (dateString: string) => {
    const date = new Date(dateString);
    const diffInHours = Math.floor(
      (Date.now() - date.getTime()) / (1000 * 60 * 60)
    );
    if (diffInHours < 24) return `${Math.max(0, diffInHours)}h ago`;
    return `${Math.floor(diffInHours / 24)}d ago`;
  };

  const getRoleBadge = (role: string) => {
    const isAdmin = role === "ADMIN";
    const Icon = isAdmin ? Crown : Users;
    return (
      <Badge
        variant={isAdmin ? "default" : "secondary"}
        className="flex items-center gap-1"
      >
        <Icon className="h-3 w-3" />
        {isAdmin ? "Admin" : "Member"}
      </Badge>
    );
  };

  const handleRoleChange = async (memberId: string, newRole: string) => {
    try {
      await changeTeamMemberRole({ userId: memberId, role: newRole }).unwrap();
      toast.success("Role updated successfully");
    } catch (error: any) {
      toast.error(error?.data?.message || "Failed to update role");
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    try {
      await removeTeamUser(memberId).unwrap();
      toast.success("Member removed from team");
    } catch (error: any) {
      toast.error(error?.data?.message || "Failed to remove member");
    }
  };

  const handleSendInvites = async (e: React.FormEvent) => {
    e.preventDefault();

    const email = emailsRef.current?.value.trim() || "";
    const message = messageRef.current?.value.trim() || "";
    const role = roleRef.current;

    try {
      const res = await sendInvite({ email, role, message }).unwrap();
      toast.success(res.message);
      setIsInviteDialogOpen(false);
    } catch (err: any) {
      toast.error(err?.data?.message || "Failed to send invite");
    }
  };

  const handleCancelInvite = async (invitationId: string) => {
    try {
      await cancelTeamInvite(invitationId).unwrap();
      toast.success("Invitation cancelled");
    } catch (err: any) {
      toast.error(err?.data?.message || "Failed to cancel invitation");
    }
  };

  const filteredMembers = teamMembers.filter((member: TeamUser) => {
    const matchesSearch =
      member.fullName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      member.email?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole = roleFilter === "all" || member.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  if (isLoadingUsers) {
    return <Loading message="Loading team members..." />;
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Team Members</h1>
          <p className="text-muted-foreground">
            Manage your team and control access to your blog
          </p>
        </div>
        <Dialog open={isInviteDialogOpen} onOpenChange={setIsInviteDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <UserPlus className="h-4 w-4 mr-2" />
              Invite Members
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Invite Team Members</DialogTitle>
              <DialogDescription>
                Send an invitation to a new team member. They'll receive an
                email with instructions to join.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSendInvites}>
              <div className="space-y-4">
                <div>
                  <Label className="mb-1" htmlFor="emails">
                    Email Address
                  </Label>
                  <Input
                    required
                    type="email"
                    placeholder="colleague@company.com"
                    ref={emailsRef}
                  />
                </div>

                <div>
                  <Label className="mb-1" htmlFor="role">
                    Role
                  </Label>
                  <Select
                    defaultValue="MEMBER"
                    onValueChange={(value: string) => (roleRef.current = value)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="MEMBER">
                        Member - Can view and write posts
                      </SelectItem>
                      <SelectItem value="ADMIN">Admin - Full access</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="mb-1" htmlFor="message">
                    Personal Message (Optional)
                  </Label>
                  <Textarea
                    id="message"
                    placeholder="Add a personal message to the invitation..."
                    ref={messageRef}
                    rows={2}
                  />
                </div>

                <div className="flex justify-end space-x-2">
                  <Button
                    variant="outline"
                    type="button"
                    onClick={() => setIsInviteDialogOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isSending}>
                    {isSending ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Sending...
                      </>
                    ) : (
                      <>
                        <Mail className="h-4 w-4 mr-2" />
                        Send Invite
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Members</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{teamMembers.length}</div>
            <p className="text-xs text-muted-foreground">Active members</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Admins</CardTitle>
            <Crown className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {teamMembers.filter((m: TeamUser) => m.role === "ADMIN").length}
            </div>
            <p className="text-xs text-muted-foreground">Team administrators</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Pending Invites
            </CardTitle>
            <Mail className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{invitations.length}</div>
            <p className="text-xs text-muted-foreground">Awaiting response</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search members..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="w-full sm:w-40">
                <SelectValue placeholder="Filter by role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Roles</SelectItem>
                <SelectItem value="ADMIN">Admin</SelectItem>
                <SelectItem value="MEMBER">Member</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Members Table */}
      <Card>
        <CardHeader>
          <CardTitle>Team Members</CardTitle>
          <CardDescription>
            Manage roles and permissions for your team
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Member</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Posts</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredMembers.map((member: TeamUser) => (
                  <TableRow key={member.id}>
                    <TableCell>
                      <div className="flex items-center space-x-3">
                        <Avatar className="h-8 w-8">
                          <AvatarImage
                            src={getImageUrl(member.image) || "/placeholder.svg"}
                            alt={member.fullName}
                          />
                          <AvatarFallback>
                            {member.fullName
                              ?.split(" ")
                              .map((n: string) => n[0])
                              .join("")}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="font-medium">{member.fullName}</div>
                          <div className="text-sm text-muted-foreground">
                            {member.email}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Select
                        value={member.role}
                        onValueChange={(value) =>
                          handleRoleChange(member.id, value)
                        }
                        disabled={
                          member.role === "ADMIN" &&
                          member.id === currentUser?.id
                        }
                      >
                        <SelectTrigger className="w-32">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="MEMBER">Member</SelectItem>
                          <SelectItem value="ADMIN">Admin</SelectItem>
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>{member.postsCount}</TableCell>
                    <TableCell>{formatDate(member.createdAt)}</TableCell>
                    <TableCell className="text-right">
                      {member.id !== currentUser?.id && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <DropdownMenuItem
                                  onSelect={(e) => e.preventDefault()}
                                  className="text-destructive"
                                >
                                  <Trash2 className="h-4 w-4 mr-2" />
                                  Remove Member
                                </DropdownMenuItem>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>
                                    Remove Team Member
                                  </AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Are you sure you want to remove{" "}
                                    {member.fullName} from the team? This action
                                    cannot be undone.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() =>
                                      handleRemoveMember(member.id)
                                    }
                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                  >
                                    Remove Member
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden space-y-4">
            {filteredMembers.map((member: TeamUser) => (
              <Card key={member.id}>
                <CardContent className="pt-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <Avatar className="h-10 w-10">
                          <AvatarImage
                            src={getImageUrl(member.image) || "/placeholder.svg"}
                            alt={member.fullName}
                          />
                          <AvatarFallback>
                            {member.fullName
                              ?.split(" ")
                              .map((n: string) => n[0])
                              .join("")}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="font-medium">{member.fullName}</div>
                          <div className="text-sm text-muted-foreground">
                            {member.email}
                          </div>
                        </div>
                      </div>
                      {member.id !== currentUser?.id && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRemoveMember(member.id)}
                          className="text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>

                    <div className="flex items-center justify-between">
                      {getRoleBadge(member.role)}
                      <span className="text-xs text-muted-foreground">
                        {member.postsCount} posts
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Pending Invitations */}
      {invitations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Pending Invitations</CardTitle>
            <CardDescription>
              Invitations that haven't been accepted yet
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {invitations.map((invitation: TeamInvite) => (
                <div
                  key={invitation.id}
                  className="flex items-center justify-between p-4 border rounded-lg"
                >
                  <div className="space-y-1">
                    <div className="font-medium">{invitation.email}</div>
                    <div className="text-sm text-muted-foreground">
                      Invited as {invitation.role} by{" "}
                      {invitation.invitedBy?.fullName} •{" "}
                      {formatTimeAgo(invitation.createdAt)}
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleCancelInvite(invitation.id)}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
