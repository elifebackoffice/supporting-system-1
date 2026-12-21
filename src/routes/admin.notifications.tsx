import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bell, Plus, Send, Users, User, AlertCircle, Clock } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  sendStaffNotification,
  listAdminNotifications,
} from "@/lib/notifications.functions";
import { listPublicJobCategories, listStaffDirectory } from "@/lib/backoffice.functions";

export const Route = createFileRoute("/admin/notifications")({
  component: AdminNotificationsPage,
  head: () => ({
    meta: [
      { title: "Notifications | Elife Admin" },
      { name: "description", content: "Send announcements and notices directly to staff members." },
    ],
  }),
});

function AdminNotificationsPage() {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);

  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [priority, setPriority] = useState<"normal" | "important" | "urgent">("normal");
  const [targetType, setTargetType] = useState<"all" | "category" | "staff">("all");
  const [targetId, setTargetId] = useState<string>("");

  const listNotifications = useServerFn(listAdminNotifications);
  const sendNotification = useServerFn(sendStaffNotification);

  const { data: notifications = [], isLoading } = useQuery({
    queryKey: ["admin-notifications"],
    queryFn: () => listNotifications(),
  });

  const { data: categories = [] } = useQuery({
    queryKey: ["job-categories-public"],
    queryFn: () => listPublicJobCategories(),
  });

  const { data: staffList = [] } = useQuery({
    queryKey: ["staff-directory-public"],
    queryFn: () => listStaffDirectory(),
  });

  const sendMutation = useMutation({
    mutationFn: sendNotification,
    onSuccess: () => {
      toast.success("Notification sent to staff successfully!");
      setCreateOpen(false);
      setTitle("");
      setMessage("");
      setPriority("normal");
      setTargetType("all");
      setTargetId("");
      void queryClient.invalidateQueries({ queryKey: ["admin-notifications"] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Failed to send notification");
    },
  });
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Please enter a notification title.");
      return;
    }
    if (!message.trim()) {
      toast.error("Please enter a notification message.");
      return;
    }
    if ((targetType === "category" || targetType === "staff") && !targetId) {
      toast.error(`Please select a specific ${targetType === "category" ? "job category" : "staff member"}.`);
      return;
    }

    sendMutation.mutate({
      data: {
        title: title.trim(),
        message: message.trim(),
        priority,
        target_type: targetType,
        target_id: targetId ? targetId : null,
      },
    });
  };

  const getPriorityBadge = (p: string) => {
    switch (p) {
      case "urgent":
        return <Badge variant="destructive">Urgent</Badge>;
      case "important":
        return <Badge className="bg-amber-600 text-white hover:bg-amber-700">Important</Badge>;
      default:
        return <Badge variant="secondary">Normal</Badge>;
    }
  };

  return (
    <div className="space-y-6 p-4 sm:p-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Bell className="h-6 w-6 text-primary" /> Staff Notifications
          </h1>
          <p className="text-sm text-muted-foreground">
            Send announcements, alerts, and priority messages directly to all staff or targeted groups.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)} className="gap-2 self-start sm:self-auto">
          <Plus className="h-4 w-4" /> Send Notification
        </Button>
      </div>

      {/* Notifications History */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Sent Notifications History</CardTitle>
          <CardDescription>
            View previously broadcasted staff notifications and their audience reach.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="py-12 text-center text-sm text-muted-foreground">Loading notifications...</div>
          ) : notifications.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              No notifications sent yet. Click &quot;Send Notification&quot; to create your first broadcast.
            </div>
          ) : (
            <div className="space-y-3">
              {notifications.map((item: any) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-border/80 bg-card p-4 transition-all hover:border-border"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-foreground">{item.title}</h3>
                      {getPriorityBadge(item.priority)}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Clock className="h-3.5 w-3.5" />
                      {new Date(item.created_at).toLocaleString()}
                    </div>
                  </div>

                  <p className="mt-2 text-sm text-muted-foreground whitespace-pre-line">{item.message}</p>

                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border/50 pt-2 text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">Target Audience:</span>
                    {item.target_type === "all" ? (
                      <Badge variant="outline" className="gap-1">
                        <Users className="h-3 w-3" /> All Staff
                      </Badge>
                    ) : item.target_type === "category" ? (
                      <Badge variant="outline" className="gap-1">
                        Category: {categories.find((c: any) => c.id === item.target_id)?.label || "Specific Category"}

                      
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="gap-1">
                        <User className="h-3 w-3" /> Specific Staff
                      </Badge>
                    )}
                    <span className="ml-auto text-xs opacity-80">By: {item.sender_name}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Send Notification Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Send Staff Notification</DialogTitle>
            <DialogDescription>
              Broadcast a message to all staff members or send it to specific workers.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="title">Notification Title *</Label>
              <Input
                id="title"
                placeholder="e.g., Urgent: New Weekend Job Openings"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={120}
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Priority Level</Label>
                <Select value={priority} onValueChange={(val: any) => setPriority(val)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="normal">Normal</SelectItem>
                    <SelectItem value="important">Important (Amber)</SelectItem>
                    <SelectItem value="urgent">Urgent (Red)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Target Audience</Label>
                <Select
                  value={targetType}
                  onValueChange={(val: any) => {
                    setTargetType(val);
                    setTargetId("");
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Staff Members</SelectItem>
                    <SelectItem value="category">By Job Category</SelectItem>
                    <SelectItem value="staff">Individual Staff Member</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

          

                        {targetType === "category" && (
              <div className="space-y-1.5">
                <Label>Select Job Category *</Label>
                <Select value={targetId} onValueChange={setTargetId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose category..." />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((cat: any) => (
                      <SelectItem key={cat.id} value={cat.id}>
                        {cat.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {targetType === "staff" && (
              <div className="space-y-1.5">
                <Label>Select Staff Member *</Label>
                <Select value={targetId} onValueChange={setTargetId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose staff member..." />
                  </SelectTrigger>
                  <SelectContent>
                    {staffList.map((st: any) => (
                      <SelectItem key={st.user_id} value={st.user_id}>
                        {st.full_name} ({st.mobile_number})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="message">Message Body *</Label>
              <Textarea
                id="message"
                placeholder="Write the notification announcement here..."
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                maxLength={1000}
                required
              />
            </div>

            <DialogFooter className="gap-2 pt-2 sm:gap-0">
              <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={sendMutation.isPending} className="gap-2">
                <Send className="h-4 w-4" />
                {sendMutation.isPending ? "Sending..." : "Send Now"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
