const fs = require('fs');
let c = fs.readFileSync('src/main.jsx', 'utf8');
const startTag = '{activeTab === "footer" && (';
const startIdx = c.indexOf(startTag);
if (startIdx === -1) {
  console.log("start not found");
  process.exit(1);
}
let endTag = '        )}';
const endIdx = c.indexOf(endTag, startIdx + startTag.length);
if (endIdx === -1) {
  console.log("end not found");
  process.exit(1);
}
const replacement = `{activeTab === "footer" && (
          <form className="form-panel fade-in" onSubmit={save}>
            <div className="form-panel-header">
              <h2>Footer</h2>
              <button type="submit" className="primary-btn"><Settings size={16} /> Save Section</button>
            </div>
            
            <div className="admin-form-section">
              <h3>Company Information</h3>
              <TextArea label="About Text" value={form.footer?.about} onChange={(value) => update("footer.about", value)} />
            </div>

            <div className="admin-form-section">
              <h3>Contact Details</h3>
              <div className="form-row">
                <TextInput label="Address" value={form.footer?.address} onChange={(value) => update("footer.address", value)} />
                <TextInput label="Phone" value={form.footer?.phone} onChange={(value) => update("footer.phone", value)} />
              </div>
              <div className="form-row">
                <TextInput label="Email" value={form.footer?.email} onChange={(value) => update("footer.email", value)} />
                <TextInput label="Reservation Phone" value={form.footer?.reservationPhone} onChange={(value) => update("footer.reservationPhone", value)} />
              </div>
            </div>

            <div className="admin-form-section">
              <h3>Operating Hours</h3>
              <div className="nested-editor-grid">
                {hours.map((line, index) => (
                  <div className="nested-editor-card" key={index}>
                    <div className="nested-editor-card-header">
                      <h4>Slot {index + 1}</h4>
                    </div>
                    <TextInput label="Label (e.g. Mon-Fri)" value={line.label} onChange={(value) => update(\`footer.hours.\${index}.label\`, value)} />
                    <TextInput label="Value (e.g. 9 AM - 10 PM)" value={line.value} onChange={(value) => update(\`footer.hours.\${index}.value\`, value)} />
                  </div>
                ))}
              </div>
            </div>
          </form>
        )}`;
c = c.substring(0, startIdx) + replacement + c.substring(endIdx + endTag.length);
fs.writeFileSync('src/main.jsx', c);
console.log("Fixed main.jsx");
