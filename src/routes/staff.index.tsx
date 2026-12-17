   {viewingJob?.short_description}

              <DialogFooter className="flex-row justify-between sm:justify-between gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const targetJob = viewingJob;
                    setViewingJob(null);
                    setWalletModalType(null);
                    if (targetJob) {
                      setActiveTab(targetJob.work_status === "completed" ? "completed" : "claimed");
                      setTimeout(() => {
                        const el = document.getElementById(`job-${targetJob.id}`);
                        el?.scrollIntoView({ behavior: "smooth", block: "center" });
                      }, 150);
                    }
                  }}
                >
                  View in Tab List
                </Button>
                <Button size="sm" onClick={() => setViewingJob(null)}>
                  Close
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* TAB 1: AVAILABLE JOBS */}
          <TabsContent value="available" className="mt-4">
            {isLoading ? (
              <div className="flex h-48 items-center justify-center">
                <Loader2 className="mr-2 h-5 w-5 animate-spin text-muted-foreground" />
                <span className="text-xs text-muted-foreground">Loading available jobs...</span>
              </div>
            ) : availableJobs.length === 0 ? (
              <div className="rounded-lg border border-dashed p-8 text-center">
                <p className="text-sm font-medium text-muted-foreground">No available jobs at the moment</p>
                <p className="mt-1 text-xs text-muted-foreground/80">
                  Check back later or contact your supervisor to update your location and categories.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {availableJobs.map((job) => (
                  <StaffJobCard
                    key={job.id}
                    job={job}
                    onClaim={(id) => claimMutation.mutate(id)}
                    isClaiming={claimMutation.isPending && claimMutation.variables === job.id}
                  />
                ))}
              </div>
            )}
          </TabsContent>

          {/* TAB 2: CLAIMED ACTIVE JOBS */}
          <TabsContent value="claimed" className="mt-4">
            {isLoading ? (
              <div className="flex h-48 items-center justify-center">
                <Loader2 className="mr-2 h-5 w-5 animate-spin text-muted-foreground" />
                <span className="text-xs text-muted-foreground">Loading claimed jobs...</span>
              </div>
            ) : activeClaimedJobs.length === 0 ? (
              <div className="rounded-lg border border-dashed p-8 text-center">
                <p className="text-sm font-medium text-muted-foreground">No active claimed jobs</p>
                <p className="mt-1 text-xs text-muted-foreground/80">
                  Switch to the "Available" tab to browse and claim opportunities matching your profile.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {activeClaimedJobs.map((job) => (
                  <ClaimedJobCard
  key={job.id}
  job={job}
  tab="claimed"
  onOpenRemarks={handleOpenRemarks}
  onMarkCompleted={handleOpenCompleteDialog}
  onRevoke={handleOpenRevokeDialog}
/>

                ))}
              </div>
            )}
          </TabsContent>

          {/* TAB 3: COMPLETED JOBS */}
          <TabsContent value="completed" className="mt-4">
            {isLoading ? (
              <div className="flex h-48 items-center justify-center">
                <Loader2 className="mr-2 h-5 w-5 animate-spin text-muted-foreground" />
                <span className="text-xs text-muted-foreground">Loading completed jobs...</span>
              </div>
            ) : completedJobs.length === 0 ? (
              <div className="rounded-lg border border-dashed p-8 text-center">
                <p className="text-sm font-medium text-muted-foreground">No completed jobs yet</p>
                <p className="mt-1 text-xs text-muted-foreground/80">
                  When you finish your tasks on claimed jobs, mark them as completed to move them here.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {completedJobs.map((job) => (
                  <ClaimedJobCard
                    key={job.id}
                    job={job}
                    tab="completed"
                    onOpenRemarks={handleOpenRemarks}
                    onRevoke={handleOpenRevokeDialog}
                  />
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </main>

      {/* Remarks Modal Dialog */}
            {/* Remarks Modal Dialog */}
      <Dialog open={remarksDialogOpen} onOpenChange={setRemarksDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-primary" />
              Job Remarks &amp; Notes
            </DialogTitle>
            <DialogDescription className="text-xs">
              {selectedJob?.title} &ndash; Keep notes, findings, or task progress updated for your supervisor.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <Textarea
              placeholder="Enter your remarks, updates, or completion findings here..."
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              rows={4}
              className="text-xs"
            />
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRemarksDialogOpen(false)}
              disabled={saveRemarksMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={() => {
                if (selectedJob) {
                  saveRemarksMutation.mutate({ jobId: selectedJob.id, text: remarks });
                }
              }}
              disabled={saveRemarksMutation.isPending}
            >
              {saveRemarksMutation.isPending ? (
                <>
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Remarks"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Complete Job Confirmation Dialog (Must be outside remarksDialogOpen) */}
      <Dialog open={completeDialogOpen} onOpenChange={setCompleteDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-5 w-5" />
              Complete Job
            </DialogTitle>
            <DialogDescription className="text-xs">
              {completingJob?.title} &ndash; You must add completion remarks or notes before marking this job as completed for admin approval.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2 py-2">
            <label className="text-xs font-semibold text-foreground flex items-center justify-between">
              <span>
                Completion Remarks / Findings <span className="text-destructive">*</span>
              </span>
              <span className="text-[11px] text-muted-foreground font-normal">
                {completionRemarks.trim().length} / 1000
              </span>
            </label>
            <Textarea
              placeholder="Describe the work done, customer feedback, or key observations (required)..."
              value={completionRemarks}
              onChange={(e) => setCompletionRemarks(e.target.value)}
              rows={4}
              className="text-xs"
            />
            {!completionRemarks.trim() && (
              <p className="text-[11px] text-destructive font-medium">
                Remarks are mandatory to complete this job.
              </p>
            )}
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCompleteDialogOpen(false)}
              disabled={markCompletedMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              disabled={!completionRemarks.trim() || markCompletedMutation.isPending}
              onClick={() => {
                if (!completingJob) return;
                if (!completionRemarks.trim()) {
                  toast.error("Remarks are required before marking the job as completed.");
                  return;
                }
                markCompletedMutation.mutate({
                  jobId: completingJob.id,
                  remarks: completionRemarks,
                });
              }}
            >
              {markCompletedMutation.isPending ? (
                <>
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  Completing...
                </>
              ) : (
                "Confirm & Complete Job"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Revoke Claim Confirmation Dialog */}
      <Dialog open={revokeDialogOpen} onOpenChange={setRevokeDialogOpen}>

        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <Undo2 className="h-5 w-5" />
              {isRevokingCompleted ? "Move Job Back to Claimed?" : "Revoke Job Claim"}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {isRevokingCompleted ? (
                <>
                  Are you sure you want to revert <strong>{selectedJob?.title}</strong>? This will
                  move the job back to your <strong>Claimed</strong> tab so you can continue
                  working on it.
                </>
              ) : (
                <>
                  Are you sure you want to revoke your claim for <strong>{selectedJob?.title}</strong>?
                  This will release your slot back to the available jobs pool.
                </>
              )}
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRevokeDialogOpen(false)}
              disabled={revokeJobMutation.isPending || revertToClaimedMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant={isRevokingCompleted ? "default" : "destructive"}
              size="sm"
              onClick={() => {
                if (!selectedJob) return;
                if (isRevokingCompleted) {
                  revertToClaimedMutation.mutate(selectedJob.id);
                } else {
                  revokeJobMutation.mutate(selectedJob.id);
                }
              }}
              disabled={
                !selectedJob || revokeJobMutation.isPending || revertToClaimedMutation.isPending
              }
            >
              {isRevokingCompleted ? (
                revertToClaimedMutation.isPending ? (
                  <>
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    Moving to Claimed...
                  </>
                ) : (
                  "Move to Claimed"
                )
              ) : revokeJobMutation.isPending ? (
                <>
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  Revoking...
                </>
              ) : (
                "Confirm Revoke"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Wallet Transaction History Dialog */}
      <Dialog open={walletModalType !== null} onOpenChange={(open) => !open && setWalletModalType(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <div className="flex items-center gap-2">
              {walletModalType === "cash" ? (
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950/50">
                  <IndianRupee className="h-4 w-4" />
                </div>
              ) : (
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100 text-amber-600 dark:bg-amber-950/50">
                  <Award className="h-4 w-4" />
                </div>
              )}
              <div>
                <DialogTitle>
                  {walletModalType === "cash" ? "Cash Wallet History" : "Point Wallet History"}
                </DialogTitle>
                <DialogDescription className="text-xs">
                  {walletModalType === "cash"
                    ? "Direct earnings credited upon task completion."
                    : "Points credited upon task performance evaluation."}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {/* Current balance header badge */}
          <div className="flex items-center justify-between rounded-lg border bg-muted/30 p-3 text-xs">
            <span className="text-muted-foreground">Current Balance:</span>
            <span className="text-base font-bold text-foreground">
              {walletModalType === "cash"
                ? `₹${wallet?.cash_balance?.toLocaleString("en-IN", { minimumFractionDigits: 2 }) ?? "0.00"}`
                : `${wallet?.point_balance ?? 0} Points`}
            </span>
          </div>

          <div className="max-h-80 overflow-y-auto space-y-2 py-1">
            {loadingTransactions ? (
              <div className="flex h-32 items-center justify-center">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-muted-foreground" />
                <span className="text-xs text-muted-foreground">Loading history...</span>
              </div>
            ) : filteredTransactions.length === 0 ? (
              <div className="rounded-md border border-dashed p-6 text-center">
                <p className="text-xs font-medium text-muted-foreground">No transactions recorded yet</p>
                <p className="mt-1 text-[11px] text-muted-foreground/70">
                  Earnings and rewards appear here once an administrator approves your completed tasks.
                </p>
              </div>
            ) : (
              filteredTransactions.map((tx) => (
                <div
                  key={tx.id}
                  onClick={() => handleViewJobDetails(tx.job_id)}
                  className="group flex cursor-pointer items-center justify-between rounded-md border p-2.5 transition-all hover:border-primary/40 hover:bg-muted/50"
                  title="Click to view full job details"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <p className="text-xs font-medium text-foreground group-hover:text-primary transition-colors">
                        {tx.job_title}
                      </p>
                      <span className="text-[10px] text-muted-foreground opacity-60 group-hover:opacity-100 flex items-center">
                        View Job <ChevronRight className="h-2.5 w-2.5 ml-0.5" />
                      </span>
                    </div>
                    <p className="text-[10px] text-muted-foreground">
                      {new Date(tx.created_at).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 text-xs font-semibold">
                    <ArrowUpRight className="h-3 w-3 text-emerald-600" />
                    {tx.wallet_type === "cash" ? (
                      <span className="text-emerald-600">
                        +₹{tx.amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </span>
                    ) : (
                      <span className="text-amber-600">+{tx.amount} Points</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setWalletModalType(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Staff Profile Details Dialog */}
      <Dialog open={profileOpen} onOpenChange={setProfileOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg">
              <User className="h-5 w-5 text-primary" /> Staff Profile Details
            </DialogTitle>
            <DialogDescription>
              {isEditingProfile
                ? "Update your photo, contact details, address, and work preferences below."
                : "Your registration information, location jurisdiction, and selected preferences."}
            </DialogDescription>
          </DialogHeader>

          {loadingProfile ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <Loader2 className="h-8 w-8 animate-spin" />
              <p className="mt-2 text-xs">Loading profile information...</p>
            </div>
          ) : staffProfile ? (
            isEditingProfile ? (
              /* --- EDIT PROFILE MODE --- */
              <div className="space-y-4 py-1 text-sm">
                {/* Photo Upload in Edit Mode */}
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed bg-muted/20 p-4 text-center">
                  <div className="relative">
                    {editFormData.avatar_url || staffProfile?.avatar_url ? (
                      <img
                        src={editFormData.avatar_url || staffProfile?.avatar_url}
                        alt="Profile preview"
                        className="h-20 w-20 rounded-full object-cover ring-2 ring-primary/40 shadow-sm"
                      />
                    ) : (
                      <div className="flex h-20 w-20 items-center justify-center rounded-full bg-muted text-muted-foreground ring-2 ring-border">
                        <User className="h-8 w-8" />
                      </div>
                    )}

                    <label
                      htmlFor="avatar-upload"
                      className="absolute bottom-0 right-0 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground shadow hover:bg-primary/90 transition-colors"
                      title="Upload photo"
                    >
                      {uploadingPhoto ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Camera className="h-3.5 w-3.5" />
                      )}
                    </label>
                    <input
                      id="avatar-upload"
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={uploadingPhoto}
                      onChange={handlePhotoSelected}
                    />
                  </div>
                  <label htmlFor="avatar-upload" className="mt-2 text-xs font-semibold text-primary hover:underline cursor-pointer">
                    {uploadingPhoto ? "Uploading..." : "Change Profile Photo"}
                  </label>
                  <p className="text-[11px] text-muted-foreground">Supports JPG / PNG (under 5MB)</p>
                </div>

                <div className="rounded-md border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-300">
                  Name, Mobile Number, DOB, and Panchayath / Ward cannot be changed directly. Contact your admin for location or name updates.
                </div>

                {/* Full Address */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground uppercase">
                    Full Address (പൂർണ്ണ വിലാസം) *
                  </label>
                  <Textarea
                    rows={3}
                    className="text-xs"
                    value={editFormData.full_address}
                    onChange={(e) => setEditFormData({ ...editFormData, full_address: e.target.value })}
                    placeholder="House name, street, post office..."
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {/* WhatsApp */}
                  <div className="space-y-1">
                    <label className="font-semibold text-muted-foreground">WhatsApp Number</label>
                    <div className="flex items-center">
                      <span className="inline-flex h-9 items-center rounded-l-md border border-r-0 border-input bg-muted px-2.5 text-xs text-muted-foreground">
                        +91
                      </span>
                      <Input
                        className="rounded-l-none h-9 text-xs"
                        maxLength={10}
                        value={editFormData.whatsapp_number}
                        onChange={(e) =>
                          setEditFormData({ ...editFormData, whatsapp_number: e.target.value.replace(/\D/g, "") })
                        }
                        placeholder="10-digit number"
                      />
                    </div>
                  </div>

                  {/* Education */}
                  <div className="space-y-1">
                    <label className="font-semibold text-muted-foreground">Educational Qualification</label>
                    <Select
                      value={editFormData.education}
                      onValueChange={(val) => setEditFormData({ ...editFormData, education: val })}
                    >
                      <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="SSLC">SSLC (10th Standard)</SelectItem>
                        <SelectItem value="Plus Two">Plus Two / Higher Secondary</SelectItem>
                        <SelectItem value="Diploma">Diploma / Polytechnic</SelectItem>
                        <SelectItem value="Degree / Graduate">Degree / Graduate</SelectItem>
                        <SelectItem value="Post Graduate">Post Graduate (PG)</SelectItem>
                        <SelectItem value="Other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Marital Status */}
                  <div className="space-y-1">
                    <label className="font-semibold text-muted-foreground">Marital Status</label>
                    <Select
                      value={editFormData.marital_status}
                      onValueChange={(val) => setEditFormData({ ...editFormData, marital_status: val })}
                    >
                      <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="married">Married (വിവാഹിത)</SelectItem>
                        <SelectItem value="unmarried">Unmarried (അവിവാഹിത)</SelectItem>
                        <SelectItem value="divorced">Divorced (വിവാഹമോചിത)</SelectItem>
                        <SelectItem value="widow">Widow (വിധവ)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Daily Availability */}
                  <div className="space-y-1">
                    <label className="font-semibold text-muted-foreground">Daily Available Time</label>
                    <Select
                      value={editFormData.daily_availability}
                      onValueChange={(val) => setEditFormData({ ...editFormData, daily_availability: val })}
                    >
                      <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1-2 Hours">1 - 2 Hours / Day</SelectItem>
                        <SelectItem value="3-4 Hours">3 - 4 Hours / Day</SelectItem>
                        <SelectItem value="5-6 Hours">5 - 6 Hours / Day</SelectItem>
                        <SelectItem value="Full Time">Full Time</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Device */}
                  <div className="space-y-1">
                    <label className="font-semibold text-muted-foreground">Available Device</label>
                    <Select
                      value={editFormData.available_device}
                      onValueChange={(val) => setEditFormData({ ...editFormData, available_device: val })}
                    >
                      <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="smartphone">Smartphone Only</SelectItem>
                        <SelectItem value="computer">Computer / Laptop</SelectItem>
                        <SelectItem value="both">Both Smartphone & PC</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Internet */}
                  <div className="space-y-1">
                    <label className="font-semibold text-muted-foreground">Internet Facility</label>
                    <Select
                      value={editFormData.internet_facility}
                      onValueChange={(val) => setEditFormData({ ...editFormData, internet_facility: val })}
                    >
                      <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="yes">Yes (Available)</SelectItem>
                        <SelectItem value="no">No</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Work Mode */}
                  <div className="space-y-1">
                    <label className="font-semibold text-muted-foreground">Preferred Work Mode</label>
                    <Select
                      value={editFormData.work_mode}
                      onValueChange={(val) => setEditFormData({ ...editFormData, work_mode: val })}
                    >
                      <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="online">Work from Home (Online)</SelectItem>
                        <SelectItem value="offline">Office / Field (Offline)</SelectItem>
                        <SelectItem value="both">Both (Online & Offline)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Previous Experience */}
                  <div className="space-y-1">
                    <label className="font-semibold text-muted-foreground">Previous Experience</label>
                    <Select
                      value={editFormData.previous_experience}
                      onValueChange={(val) => setEditFormData({ ...editFormData, previous_experience: val })}
                    >
                      <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="fresher">Fresher (തുടക്കക്കാരി)</SelectItem>
                        <SelectItem value="less_than_1">Less than 1 Year</SelectItem>
                        <SelectItem value="1_to_3">1 to 3 Years</SelectItem>
                        <SelectItem value="more_than_3">More than 3 Years</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Payment Preference */}
                  <div className="col-span-1 sm:col-span-2 space-y-1">
                    <label className="font-semibold text-muted-foreground">Payment Preference</label>
                    <Select
                      value={editFormData.payment_preference}
                      onValueChange={(val) => setEditFormData({ ...editFormData, payment_preference: val })}
                    >
                      <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="upi">UPI / GPay / PhonePe</SelectItem>
                        <SelectItem value="bank">Bank Account Transfer</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            ) : (
              /* --- VIEW PROFILE MODE --- */
              <div className="space-y-5 text-sm">
                {/* Profile Photo Header Card */}
                <div className="flex flex-col items-center justify-center rounded-xl border bg-gradient-to-b from-muted/40 to-muted/10 p-5 text-center">
                  <div
                    className="relative group cursor-pointer"
                    onClick={() => {
                      if (staffProfile.avatar_url) setLightboxOpen(true);
                    }}
                  >
                    {staffProfile.avatar_url ? (
                      <div className="relative">
                        <img
                          src={staffProfile.avatar_url}
                          alt={staffProfile.full_name || "Staff Photo"}
                          className="h-24 w-24 rounded-full object-cover ring-4 ring-background shadow-md transition-transform duration-200 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
                          <Maximize2 className="h-5 w-5 text-white" />
                        </div>
                      </div>
                    ) : (
                      <div className="flex h-24 w-24 items-center justify-center rounded-full bg-primary/10 text-2xl font-bold text-primary ring-4 ring-background shadow-md">
                        {staffProfile.full_name ? (
                          staffProfile.full_name.charAt(0).toUpperCase()
                        ) : (
                          <User className="h-10 w-10 text-muted-foreground" />
                        )}
                      </div>
                    )}
                  </div>
                  <h3 className="mt-2.5 text-base font-bold text-foreground">
                    {staffProfile.full_name || "Staff Member"}
                  </h3>
                  <p className="text-xs text-muted-foreground">+91 {staffProfile.mobile_number || "—"}</p>
                  {staffProfile.avatar_url && (
                    <button
                      type="button"
                      onClick={() => setLightboxOpen(true)}
                      className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                    >
                      <Maximize2 className="h-3 w-3" /> Click photo to enlarge
                    </button>
                  )}
                </div>

                {/* Staff rank */}
                <div className="rounded-lg border border-amber-300/60 bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-rose-500/10 p-3.5">
                  <div className="flex items-center gap-2">
                    <Award className="h-4 w-4 text-amber-600" />
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">My Rank</h4>
                  </div>
                  {staffProfile.rank ? (
                    <Badge className="mt-2 border-amber-300 bg-amber-100 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
                      {staffProfile.rank}
                    </Badge>
                  ) : (
                    <p className="mt-2 text-xs text-muted-foreground">Your rank has not been assigned yet.</p>
                  )}
                </div>

                {/* Personal Information */}
                <div className="rounded-lg border p-3.5 bg-muted/20 space-y-2">
                  <h4 className="font-semibold text-xs tracking-wider uppercase text-muted-foreground">
                    Personal Information
                  </h4>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div><span className="text-muted-foreground">Name:</span> <p className="font-medium">{staffProfile.full_name || "—"}</p></div>
                    <div><span className="text-muted-foreground">Mobile:</span> <p className="font-medium">+91 {staffProfile.mobile_number || "—"}</p></div>
                    <div><span className="text-muted-foreground">WhatsApp:</span> <p className="font-medium">{staffProfile.whatsapp_number ? `+91 ${staffProfile.whatsapp_number}` : "—"}</p></div>
                    <div><span className="text-muted-foreground">Email:</span> <p className="font-medium">{staffProfile.email || "—"}</p></div>
                    <div><span className="text-muted-foreground">DOB:</span> <p className="font-medium">{staffProfile.date_of_birth || "—"}</p></div>
                    <div><span className="text-muted-foreground">Marital Status:</span> <p className="font-medium capitalize">{staffProfile.marital_status || "—"}</p></div>
                    <div className="col-span-2"><span className="text-muted-foreground">Education:</span> <p className="font-medium">{staffProfile.education || "—"}</p></div>
                  </div>
                </div>

                {/* Location & Jurisdiction */}
                <div className="rounded-lg border p-3.5 bg-muted/20 space-y-2">
                  <h4 className="font-semibold text-xs tracking-wider uppercase text-muted-foreground">
                    Address & Location
                  </h4>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="col-span-2"><span className="text-muted-foreground">Address:</span> <p className="font-medium">{staffProfile.full_address || "—"}</p></div>
                    <div><span className="text-muted-foreground">Panchayath:</span> <p className="font-medium">{staffProfile.panchayath_name || "—"}</p></div>
                    <div><span className="text-muted-foreground">Ward No:</span> <p className="font-medium">{staffProfile.ward_number || "—"}</p></div>
                    <div><span className="text-muted-foreground">District:</span> <p className="font-medium capitalize">{staffProfile.district || "—"}</p></div>
                  </div>
                </div>

                {/* Selected Job Categories */}
                <div className="rounded-lg border p-3.5 bg-muted/20 space-y-2">
                  <h4 className="font-semibold text-xs tracking-wider uppercase text-muted-foreground">
                    Selected Job Categories
                  </h4>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {staffProfile.selected_categories && staffProfile.selected_categories.length > 0 ? (
                      staffProfile.selected_categories.map((cat, idx) => (
                        <Badge key={idx} variant="secondary" className="text-xs">
                          {typeof cat === "string" ? cat : (cat as any)?.name || String(cat)}
                        </Badge>
                      ))
                    ) : staffProfile.primary_category ? (
                      <Badge variant="secondary" className="text-xs">
                        {staffProfile.primary_category}
                      </Badge>
                    ) : (
                      <p className="text-xs text-muted-foreground">No specific category selected.</p>
                    )}
                  </div>
                </div>

                {/* Skills */}
                <div className="rounded-lg border border-violet-200/70 bg-violet-500/5 p-3.5 space-y-3 dark:border-violet-900">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-violet-600" />
                    <h4 className="font-semibold text-xs tracking-wider uppercase text-muted-foreground">My Skills</h4>
                  </div>
                  <form
                    className="flex gap-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      if (newSkill.trim()) addStaffSkillMutation.mutate({ data: { skill_name: newSkill } });
                    }}
                  >
                    <Input
                      value={newSkill}
                      onChange={(event) => setNewSkill(event.target.value)}
                      maxLength={60}
                      placeholder="Add a skill (e.g. Data entry)"
                      aria-label="Add a skill"
                      className="h-9 text-xs"
                    />
                    <Button
                      type="submit"
                      size="sm"
                      disabled={!newSkill.trim() || addStaffSkillMutation.isPending}
                      className="shrink-0 gap-1.5"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add
                    </Button>
                  </form>
                  {loadingStaffSkills ? (
                    <p className="text-xs text-muted-foreground">Loading your skills…</p>
                  ) : staffSkills.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {staffSkills.map((skill) => (
                        <div key={skill.id} className="inline-flex items-center gap-1 rounded-full border border-violet-300/70 bg-background px-2.5 py-1 text-xs dark:border-violet-800">
                          <span>{skill.skill_name}</span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Remove ${skill.skill_name}`}
                            className="size-5 rounded-full text-muted-foreground hover:text-destructive"
                            disabled={removeStaffSkillMutation.isPending}
                            onClick={() => removeStaffSkillMutation.mutate({ data: { id: skill.id } })}
                          >
                            <X className="size-3" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">Add skills to help admins understand your experience.</p>
                  )}
                </div>

                {/* Work Setup & Payment */}
                <div className="rounded-lg border p-3.5 bg-muted/20 space-y-2">
                  <h4 className="font-semibold text-xs tracking-wider uppercase text-muted-foreground">
                    Work Setup &amp; Payment
                  </h4>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div><span className="text-muted-foreground">Work Mode:</span> <p className="font-medium capitalize">{staffProfile.work_mode || "—"}</p></div>
                    <div><span className="text-muted-foreground">Daily Time:</span> <p className="font-medium">{staffProfile.daily_availability || "—"}</p></div>
                    <div><span className="text-muted-foreground">Device:</span> <p className="font-medium capitalize">{staffProfile.available_device || "—"}</p></div>
                    <div><span className="text-muted-foreground">Internet:</span> <p className="font-medium capitalize">{staffProfile.internet_facility || "—"}</p></div>
                    <div><span className="text-muted-foreground">Experience:</span> <p className="font-medium capitalize">{staffProfile.previous_experience ? staffProfile.previous_experience.replace(/_/g, " ") : "—"}</p></div>
                    <div className="col-span-2"><span className="text-muted-foreground">Payment Preference:</span> <p className="font-medium capitalize">{staffProfile.payment_preference || "—"}</p></div>
                  </div>
                </div>
              </div>
            )
          ) : (
            <p className="text-sm text-muted-foreground">Unable to load profile details.</p>
          )}

          <DialogFooter>
            {isEditingProfile ? (
              <>
                <Button variant="outline" size="sm" onClick={() => setIsEditingProfile(false)}>
                  Cancel
                </Button>
                <Button
                  size="sm"
                  onClick={() => saveProfileMutation.mutate()}
                  disabled={saveProfileMutation.isPending}
                >
                  {saveProfileMutation.isPending ? "Saving..." : "Save Changes"}
                </Button>
              </>
            ) : (
              <>
                <Button variant="outline" size="sm" onClick={startEditing}>
                  Edit Profile
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setProfileOpen(false)}>
                  Close
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Lightbox / Full-screen Photo Dialog */}
      <Dialog open={lightboxOpen} onOpenChange={setLightboxOpen}>
        <DialogContent className="max-w-md border-none bg-black/90 p-3 text-white shadow-2xl sm:max-w-lg backdrop-blur-md">
          <div className="flex flex-col items-center justify-center p-2">
            <img
              src={staffProfile?.avatar_url || ""}
              alt={staffProfile?.full_name || "Profile Photo"}
              className="max-h-[75vh] w-auto max-w-full rounded-lg object-contain shadow-2xl"
            />
            <p className="mt-3 text-xs text-zinc-300 font-medium">
              {staffProfile?.full_name || "Profile Photo"}
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
