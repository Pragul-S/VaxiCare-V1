import { useEffect, useState } from "react";
import Button from "../components/Button";
import DataTable from "../components/DataTable";
import FormInput from "../components/FormInput";
import { CalendarIcon } from "../components/Icons";
import LoadingSpinner from "../components/LoadingSpinner";
import StatusBadge from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import DashboardLayout from "../layouts/DashboardLayout";
import api, { getErrorMessage } from "../services/api";
import { formatDate } from "../utils/formatters";

export default function AppointmentsPage() {
  const { user } = useAuth();
  const isStaffOrAdmin = user?.role === "staff" || user?.role === "admin";
  const todayStr = new Date().toISOString().split("T")[0];

  const [appointments, setAppointments] = useState([]);
  const [children, setChildren] = useState([]);
  const [hospitals, setHospitals] = useState([]);
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [bookForm, setBookForm] = useState({
    child_id: "",
    hospital_id: "",
    appointment_date: todayStr,
    appointment_time: "",
    vaccine_name: "",
    notes: "",
  });
  const [booking, setBooking] = useState(false);

  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [rescheduleForm, setRescheduleForm] = useState({
    appointment_date: todayStr,
    appointment_time: "",
  });
  const [rescheduleSlots, setRescheduleSlots] = useState([]);

  const loadData = () => {
    setLoading(true);
    Promise.all([
      api.get("/appointments"),
      api.get("/children", { params: { limit: 100 } }),
      api.get("/hospitals"),
    ])
      .then(([apptRes, childRes, hospRes]) => {
        setAppointments(apptRes.data?.appointments || []);
        const childList = childRes.data?.children || [];
        const hospList = hospRes.data?.hospitals || [];
        setChildren(childList);
        setHospitals(hospList);

        setBookForm((prev) => ({
          ...prev,
          child_id: prev.child_id || childList[0]?.id || "",
          hospital_id: prev.hospital_id || hospList[0]?.id || "",
        }));
      })
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (!bookForm.hospital_id || !bookForm.appointment_date) return;
    api
      .get("/appointments/slots", {
        params: {
          hospital_id: bookForm.hospital_id,
          date: bookForm.appointment_date,
        },
      })
      .then((res) => {
        setSlots(res.data?.slots || []);
      })
      .catch(() => setSlots([]));
  }, [bookForm.hospital_id, bookForm.appointment_date]);

  useEffect(() => {
    if (!rescheduleTarget || !rescheduleForm.appointment_date) return;
    api
      .get("/appointments/slots", {
        params: {
          hospital_id: rescheduleTarget.hospital_id,
          date: rescheduleForm.appointment_date,
        },
      })
      .then((res) => setRescheduleSlots(res.data?.slots || []))
      .catch(() => setRescheduleSlots([]));
  }, [rescheduleTarget, rescheduleForm.appointment_date]);

  const handleBook = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!bookForm.child_id || !bookForm.hospital_id || !bookForm.appointment_time) {
      setError("Please select a child, hospital, date, and available time slot.");
      return;
    }

    setBooking(true);
    try {
      const res = await api.post("/appointments", bookForm);
      setSuccess(res.data.message);
      setBookForm((prev) => ({ ...prev, appointment_time: "", vaccine_name: "", notes: "" }));
      loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBooking(false);
    }
  };

  const handleAction = async (id, action) => {
    setError("");
    setSuccess("");
    try {
      const res = await api.put(`/appointments/${id}/${action}`);
      setSuccess(res.data.message);
      loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleRescheduleSubmit = async (e) => {
    e.preventDefault();
    if (!rescheduleTarget || !rescheduleForm.appointment_time) {
      setError("Please choose a new time slot.");
      return;
    }
    try {
      const res = await api.put(
        `/appointments/${rescheduleTarget.id}/reschedule`,
        rescheduleForm
      );
      setSuccess(res.data.message);
      setRescheduleTarget(null);
      loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  if (loading) {
    return (
      <DashboardLayout title="Appointments">
        <LoadingSpinner text="Loading appointments..." />
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Appointments">
      <section className="page-header-bar">
        <div className="page-header-meta">
          <span className="page-eyebrow">
            <span className="page-eyebrow-dot" />
            Clinic Scheduling
          </span>
          <h1 className="page-main-title">Vaccination Appointments</h1>
          <p className="page-subtitle">
            Reserve real-time clinic slots, confirm bookings, reschedule visits,
            and manage appointment statuses.
          </p>
        </div>
        <div className="page-header-actions">
          <span className="date-chip">
            <CalendarIcon size={16} />
            <span>{appointments.length} Total Bookings</span>
          </span>
        </div>
      </section>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Book Vaccination Appointment</h2>
            <p className="panel-subtitle">Choose a child, hospital, date, and open clinic slot</p>
          </div>
        </div>

        {children.length === 0 ? (
          <div className="alert alert-info">
            No child records found to book an appointment.
          </div>
        ) : (
          <form onSubmit={handleBook}>
            <div className="form-grid-3">
              <FormInput
                label="Select Child"
                name="child_id"
                as="select"
                value={bookForm.child_id}
                onChange={(e) => setBookForm({ ...bookForm, child_id: e.target.value })}
                required
                options={children.map((c) => ({
                  value: c.id,
                  label: `${c.child_name} (${c.child_id})`,
                }))}
              />
              <FormInput
                label="Select Hospital"
                name="hospital_id"
                as="select"
                value={bookForm.hospital_id}
                onChange={(e) =>
                  setBookForm({
                    ...bookForm,
                    hospital_id: e.target.value,
                    appointment_time: "",
                  })
                }
                required
                options={hospitals.map((h) => ({
                  value: h.id,
                  label: h.name,
                }))}
              />
              <FormInput
                label="Appointment Date"
                name="appointment_date"
                type="date"
                min={todayStr}
                value={bookForm.appointment_date}
                onChange={(e) =>
                  setBookForm({
                    ...bookForm,
                    appointment_date: e.target.value,
                    appointment_time: "",
                  })
                }
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">
                Available Time Slots <span className="required">*</span>
              </label>
              <div className="slots-grid">
                {slots.map((slot) => (
                  <button
                    key={slot.time}
                    type="button"
                    disabled={!slot.available}
                    onClick={() =>
                      setBookForm({ ...bookForm, appointment_time: slot.time })
                    }
                    className={`slot-btn ${
                      !slot.available
                        ? "booked"
                        : bookForm.appointment_time === slot.time
                        ? "selected"
                        : ""
                    }`}
                  >
                    {slot.time}
                  </button>
                ))}
              </div>
            </div>

            <div className="form-grid">
              <FormInput
                label="Vaccine Name (Optional)"
                name="vaccine_name"
                value={bookForm.vaccine_name}
                onChange={(e) =>
                  setBookForm({ ...bookForm, vaccine_name: e.target.value })
                }
                placeholder="e.g., Pentavalent Dose 1"
              />
              <FormInput
                label="Notes (Optional)"
                name="notes"
                value={bookForm.notes}
                onChange={(e) => setBookForm({ ...bookForm, notes: e.target.value })}
                placeholder="Any notes for the hospital"
              />
            </div>

            <Button type="submit" variant="primary" disabled={booking}>
              {booking ? "Booking..." : "Book Appointment"}
            </Button>
          </form>
        )}
      </div>

      <div className="panel">
        <div className="panel-header">
          <h3 className="panel-title">Appointment History</h3>
        </div>
        <DataTable
          data={appointments}
          emptyMessage="No appointments booked yet."
          columns={[
            { key: "child_name", label: "Child" },
            { key: "hospital_name", label: "Hospital" },
            {
              key: "appointment_date",
              label: "Date",
              render: (r) => formatDate(r.appointment_date),
            },
            { key: "appointment_time", label: "Time" },
            { key: "vaccine_name", label: "Vaccine" },
            { label: "Status", render: (r) => <StatusBadge status={r.status} /> },
            {
              label: "Actions",
              render: (r) => (
                <div className="btn-row">
                  {isStaffOrAdmin && r.status === "Pending" && (
                    <Button
                      size="sm"
                      variant="success"
                      onClick={() => handleAction(r.id, "confirm")}
                    >
                      Confirm
                    </Button>
                  )}
                  {isStaffOrAdmin &&
                    (r.status === "Pending" || r.status === "Confirmed") && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setRescheduleTarget(r);
                            setRescheduleForm({
                              appointment_date: r.appointment_date,
                              appointment_time: "",
                            });
                          }}
                        >
                          Reschedule
                        </Button>
                        <Button
                          size="sm"
                          variant="slate"
                          onClick={() => handleAction(r.id, "complete")}
                        >
                          Complete
                        </Button>
                      </>
                    )}
                  {(r.status === "Pending" || r.status === "Confirmed") && (
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => handleAction(r.id, "cancel")}
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              ),
            },
          ]}
        />
      </div>

      {rescheduleTarget && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3 className="modal-title">
              Reschedule Appointment for {rescheduleTarget.child_name}
            </h3>
            <form onSubmit={handleRescheduleSubmit}>
              <FormInput
                label="New Date"
                name="new_date"
                type="date"
                min={todayStr}
                value={rescheduleForm.appointment_date}
                onChange={(e) =>
                  setRescheduleForm({
                    appointment_date: e.target.value,
                    appointment_time: "",
                  })
                }
                required
              />
              <div className="form-group">
                <label className="form-label">Select New Slot</label>
                <div className="slots-grid">
                  {rescheduleSlots.map((slot) => (
                    <button
                      key={slot.time}
                      type="button"
                      disabled={!slot.available}
                      onClick={() =>
                        setRescheduleForm({
                          ...rescheduleForm,
                          appointment_time: slot.time,
                        })
                      }
                      className={`slot-btn ${
                        !slot.available
                          ? "booked"
                          : rescheduleForm.appointment_time === slot.time
                          ? "selected"
                          : ""
                      }`}
                    >
                      {slot.time}
                    </button>
                  ))}
                </div>
              </div>
              <div className="btn-row" style={{ justifyContent: "flex-end" }}>
                <Button
                  variant="outline"
                  onClick={() => setRescheduleTarget(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary">
                  Save Reschedule
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
