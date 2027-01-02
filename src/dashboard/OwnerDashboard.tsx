import { worksOf } from '../billing/added';
import { receivedBetween } from '../billing/bill';
import { balanceOf, isDueNow, toCollect } from '../billing/ledger';
import { Card } from '../components/Card';
import { CategoryBarChart } from '../components/CategoryBarChart';
import { MonthChart } from '../components/MonthChart';
import { SourceLogo } from '../components/SourceLogo';
import { StatCard } from '../components/StatCard';
import { useLayout } from '../layout/AppLayout';
import { useLeads } from '../leads/LeadsContext';
import { customerRating, recentMonths } from '../performance/performance';
import { StaffPerformance } from '../performance/StaffPerformance';
import { changePercent, conversionsIn, enquiriesIn, previousPeriod, thisMonth } from '../reports/report';
import { TargetCard } from '../target/TargetCard';
import { BRANCHES, SERVICES, SOURCES, type Source } from '../types/lead';
import { BRANCH_COLORS } from '../components/branchColors';
import { countBy, filterByBranch } from '../utils/leads';
import { formatRupees, shortRupees } from '../utils/money';
import { useToday } from '../utils/useToday';
import { PaymentModeCard } from './PaymentModeCard';
import { LatestLeads, LowStock, TodayAppointments } from './TodayCards';

/** For the MD and manager: money, both branches side by side and how the staff are doing.
    The calls to make are left to the admins. */
export function OwnerDashboard() {
  const { branch } = useLayout();
  const { leads: allLeads } = useLeads();
  const today = useToday();
  const leads = filterByBranch(allLeads, branch);

  const month = thisMonth(today);
  const before = previousPeriod(month);
  const months = recentMonths(today);
  const unpaid = toCollect(leads);
  const appointments = leads.filter(
    (lead) => lead.bookingStatus === 'Advance Received' && lead.appointmentDate === today,
  );
  const finished = leads.filter(
    ({ bookingCompletedDate: day }) => day !== null && day >= month.from && day <= month.to,
  );
  const rating = customerRating(finished);
  const received = receivedBetween(leads, month.from, month.to);
  const receivedBefore = receivedBetween(leads, before.from, before.to);
  const enquiries = enquiriesIn(leads, month).length;
  const enquiriesBefore = enquiriesIn(leads, before).length;
  const booked = conversionsIn(leads, month).length;
  const bookedBefore = conversionsIn(leads, before).length;
  const branches = BRANCHES.filter((item) => branch === 'All' || item === branch);

  return (
    <>
      <dl className="stats lead-stats">
        <StatCard
          label="Money received this month"
          icon="bill"
          value={received}
          format={formatRupees}
          change={changePercent(received, receivedBefore)}
          hint={`${formatRupees(receivedBefore)} by this day last month`}
          to="/reports?view=amount"
        />
        <StatCard
          label="Appointments today"
          icon="bookings"
          value={appointments.length}
          hint="See calendar"
          to="/appointments"
        />
        <StatCard
          label="Leads this month"
          icon="leads"
          value={enquiries}
          change={changePercent(enquiries, enquiriesBefore)}
          hint={`${enquiriesBefore} by this day last month`}
          to="/reports?view=overall"
        />
        <StatCard
          label="Money to collect"
          icon="followUps"
          value={balanceOf(unpaid)}
          format={formatRupees}
          hint={`${formatRupees(balanceOf(unpaid.filter(isDueNow)))} is for finished work`}
          to="/billing"
        />
      </dl>
      <dl className="stats small-stats">
        <StatCard
          label="Money received today"
          value={receivedBetween(leads, today, today)}
          format={formatRupees}
          hint="See payments"
          to="/billing?view=payments"
        />
        <StatCard
          label="Booked this month"
          value={booked}
          change={changePercent(booked, bookedBefore)}
          hint={`${bookedBefore} by this day last month`}
          to="/reports?view=delivery"
        />
        <StatCard
          label="Work finished this month"
          value={finished.length}
          hint="See work report"
          to="/reports?view=work"
        />
        <StatCard
          label="Customer rating this month"
          // Counted in tenths, because the number counts up in whole steps
          value={(rating ?? 0) * 10}
          format={(tenths) => (rating === null ? 'None' : `${(tenths / 10).toFixed(1)} of 5`)}
          hint={rating === null ? 'No customer has rated yet' : 'Average for finished work'}
          to="/appointments?view=completed"
        />
      </dl>

      <div className="charts">
        <TodayAppointments leads={leads} today={today} />
        <LatestLeads leads={leads} />
      </div>
      <LowStock branch={branch} />

      {branches.map((name) => (
        <TargetCard key={name} branch={name} leads={filterByBranch(allLeads, name)} />
      ))}

      <div className="charts">
        <Card
          title="Money received by month"
          description={branch === 'All' ? 'Both branches compared' : branch}
        >
          <MonthChart
            label="Money received by month"
            months={months}
            format={formatRupees}
            shortFormat={shortRupees}
            series={branches.map((name) => ({
              name,
              color: BRANCH_COLORS[name],
              values: months.map(({ period }) =>
                receivedBetween(filterByBranch(allLeads, name), period.from, period.to),
              ),
            }))}
          />
        </Card>
        <Card title="Money received by service" description="This month">
          <CategoryBarChart
            label="Money received by service"
            name="Received"
            format={formatRupees}
            data={SERVICES.map((service) => ({
              label: service,
              count: receivedBetween(
                worksOf(leads).filter((lead) => lead.service === service),
                month.from,
                month.to,
              ),
            }))}
          />
        </Card>
      </div>

      <PaymentModeCard leads={leads} today={today} />

      {branches.map((name) => (
        <StaffPerformance key={name} branch={name} today={today} />
      ))}

      <div className="charts">
        <Card title="Leads by source" description={`${leads.length} leads`}>
          <CategoryBarChart
            label="Leads by source"
            data={countBy(leads, SOURCES, (lead) => lead.source)}
            logoOf={(source) => <SourceLogo source={source as Source} size={16} />}
          />
        </Card>
        <Card title="Leads by service" description={`${leads.length} leads`}>
          <CategoryBarChart
            label="Leads by service"
            data={countBy(leads, SERVICES, (lead) => lead.service)}
          />
        </Card>
      </div>
    </>
  );
}
