import React, { useState } from 'react';

const ContactForm = () => {
  const [formData, setFormData] = useState({ name: '', email: '', message: '' });
  const [status, setStatus] = useState('');

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus('Submitting...');
    try {
      const response = await fetch('/api/contact-submissions', { // Adjust endpoint as needed
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      if (response.ok) {
        setStatus('Submission successful! We will be in touch.');
        setFormData({ name: '', email: '', message: '' }); // Clear form
      } else {
        setStatus('Submission failed. Please try again.');
      }
    } catch (error) {
      console.error('Submission error:', error);
      setStatus('An error occurred.');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="p-6 max-w-lg mx-auto bg-gray-50 shadow-md rounded-lg">
      {/* ... Tailwind-styled input fields for name, email, message ... */}
      <div className="mt-4">
        <button type="submit" className="bg-blue-500 text-white p-2 rounded hover:bg-blue-600">
          Send Message
        </button>
      </div>
      <p className="mt-4 text-sm">{status}</p>
    </form>
  );
};

export default ContactForm;