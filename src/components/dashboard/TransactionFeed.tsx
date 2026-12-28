'use client';

import { useState, useEffect } from 'react';
import { getTransactions, getAllTransactionsForExport, type TransactionData } from '@/lib/actions/dashboard';
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CardContent, CardHeader } from "@/components/ui/card";
import { DarkCard } from "@/components/ui/card-dark";

// Button defaults to teal; on this page hover and focus use the artist's color
const accentBorderButton =
  "hover:border-[var(--color-project-accent,var(--color-bg-teal))] hover:text-[var(--color-project-accent,var(--color-bg-teal))] focus-visible:border-[var(--color-project-accent,var(--color-bg-teal))]";

interface TransactionFeedProps {
  projectId: number;
}

export default function TransactionFeed({ projectId }: TransactionFeedProps) {
  const [transactions, setTransactions] = useState<TransactionData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const pageSize = 20;

  // Fetch data when page or projectId changes
  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setError(false);
      try {
        const { data, totalCount } = await getTransactions(projectId, page, pageSize);
        setTransactions(data);
        setTotalCount(totalCount);
      } catch (error) {
        console.error("Failed to fetch transactions", error);
        setError(true);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [projectId, page]);

  // Export to CSV
  const handleExport = async () => {
    try {
      const data = await getAllTransactionsForExport(projectId);
      
      // Convert to CSV string
      const headers = ["Date", "Amount", "Tier", "Backer", "Email"];
      const csvContent = [
        headers.join(","),
        ...data.map(row => 
          [row.Date, row.Amount, `"${row.Tier}"`, `"${row.Backer}"`, row.Email].join(",")
        )
      ].join("\n");

      // Trigger download
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", `transactions_project_${projectId}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error("Failed to export transactions", error);
    }
  };

  const totalPages = Math.ceil(totalCount / pageSize);
  const startRow = (page - 1) * pageSize + 1;
  const endRow = Math.min(page * pageSize, totalCount);

  return (
    <DarkCard>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-[var(--spacing-3)]">
        <h2 className="font-heading font-medium text-[20px] text-white">Recent Contributions</h2>
        <Button variant="border" size="sm" className={`gap-2 ${accentBorderButton}`} onClick={handleExport}>
          <span className="material-symbols-rounded text-[18px]! leading-none" aria-hidden="true">download</span>
          Export CSV
        </Button>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div role="status" className="flex justify-center py-8">
            <span
              className="material-symbols-rounded text-[32px]! leading-none animate-spin"
              style={{ color: 'var(--color-project-accent, var(--color-bg-teal))' }}
              aria-hidden="true"
            >
              progress_activity
            </span>
            <span className="sr-only">Loading contributions</span>
          </div>
        ) : error ? (
          <p role="alert" className="font-body text-[16px] text-[#ff8383] text-center py-8">
            We couldn&apos;t load contributions. Refresh the page to try again.
          </p>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Amount</TableHead>
                  <TableHead>Tier</TableHead>
                  <TableHead>Backer</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead className="text-right">Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {transactions.length > 0 ? transactions.map((tx) => (
                  <TableRow key={tx.id}>
                    <TableCell className="text-white font-[600]">
                      ${Number(tx.amount).toLocaleString('en-US', { maximumFractionDigits: 0 })}
                    </TableCell>
                    <TableCell>{tx.tier_name}</TableCell>
                    <TableCell className="text-white">{tx.backer_name}</TableCell>
                    <TableCell>{tx.backer_email}</TableCell>
                    <TableCell className="text-right">
                      {new Date(tx.date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}
                    </TableCell>
                  </TableRow>
                )) : (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={5} className="text-center py-8 text-[var(--color-text-300)]">
                      No contributions yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>

            {/* Pagination Controls */}
            {totalCount > 0 && (
              <div className="flex items-center justify-between mt-4">
                <p className="font-body text-[14px] text-[var(--color-text-300)]">
                  Viewing {startRow}–{endRow} of {totalCount}
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="border"
                    size="sm"
                    className={accentBorderButton}
                    aria-label="Previous page"
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={page === 1}
                  >
                    <span className="material-symbols-rounded text-[18px]! leading-none" aria-hidden="true">chevron_left</span>
                  </Button>
                  <Button
                    variant="border"
                    size="sm"
                    className={accentBorderButton}
                    aria-label="Next page"
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                  >
                    <span className="material-symbols-rounded text-[18px]! leading-none" aria-hidden="true">chevron_right</span>
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </DarkCard>
  );
}
