const updateStatus = async (id, newStatus) => {
  const token = localStorage.getItem('jwt_token');
  try {
    const response = await fetch(`/api/contact-submissions/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}` // Secure the API call with JWT
      },
      body: JSON.stringify({ status: newStatus }),
    });

    if (response.ok) {
      // Logic to re-fetch the list or update local state
      console.log(`Submission ${id} marked as ${newStatus}`);
    }
  } catch (error) {
    console.error('Failed to update submission:', error);
  }
};
// Use this function in the SubmissionItem for 'Archive' and 'Resolve' buttons.